import assert from "node:assert/strict";
import { once } from "node:events";
import { afterEach, beforeEach, test } from "node:test";
import { createApp } from "../src/app.js";
import { hashPassword } from "../src/auth.js";
import { MemoryStore } from "../src/store/memory.js";

let server;
let origin;
let store;
const password = "una-clave-de-prueba-segura";

beforeEach(async () => {
  store = new MemoryStore({ trafficThreshold: 2 });
  const config = {
    production: false,
    publicOrigin: "http://127.0.0.1",
    adminPasswordHash: hashPassword(password, "0123456789abcdef0123456789abcdef"),
    sessionSecret: "test-session-secret-with-enough-entropy-for-tests-only",
    sessionHours: 1
  };
  const app = createApp({ config, store });
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
  config.publicOrigin = origin;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function json(path, options = {}) {
  const response = await fetch(origin + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = response.status === 204 ? null : await response.json();
  return { response, body };
}

async function login() {
  const { response } = await json("/api/admin/login", {
    method: "POST",
    headers: { Origin: origin },
    body: JSON.stringify({ password })
  });
  assert.equal(response.status, 200);
  return response.headers.get("set-cookie").split(";")[0];
}

test("expone la configuración pública sin resultados ni datos de tráfico", async () => {
  const { response, body } = await json("/api/surveys/current");
  assert.equal(response.status, 200);
  assert.equal(body.options.length, 4);
  assert.equal(body.options.some((option) => "count" in option), false);
  assert.equal("traffic" in body, false);
});

test("rechaza campos adicionales para mantener separados tráfico y respuestas", async () => {
  const survey = (await json("/api/surveys/current")).body;
  const traffic = await json("/api/traffic", {
    method: "POST",
    body: JSON.stringify({ source: "facebook", optionId: survey.options[0].id })
  });
  assert.equal(traffic.response.status, 400);

  const vote = await json("/api/responses", {
    method: "POST",
    body: JSON.stringify({ surveyId: survey.id, optionId: survey.options[0].id, source: "facebook" })
  });
  assert.equal(vote.response.status, 400);
});

test("contadores concurrentes son aditivos y los conjuntos permanecen independientes", async () => {
  const survey = (await json("/api/surveys/current")).body;
  const requests = Array.from({ length: 25 }, () => json("/api/responses", {
    method: "POST",
    body: JSON.stringify({ surveyId: survey.id, optionId: survey.options[0].id })
  }));
  await Promise.all(requests);
  await Promise.all([
    json("/api/traffic", { method: "POST", body: JSON.stringify({ source: "instagram" }) }),
    json("/api/traffic", { method: "POST", body: JSON.stringify({ source: "instagram" }) })
  ]);

  const cookie = await login();
  const { body } = await json("/api/admin/summary", { headers: { Cookie: cookie } });
  assert.equal(body.totalResponses, 25);
  assert.equal(body.totalVisits, 2);
  assert.deepEqual(body.trafficBySource, [{ source: "instagram", count: 2 }]);
  assert.equal(body.responseOptions[0].count, 25);
});

test("el resumen y los CSV requieren autenticación administrativa", async () => {
  assert.equal((await json("/api/admin/summary")).response.status, 401);
  const csvResponse = await fetch(origin + "/api/admin/export/results.csv");
  assert.equal(csvResponse.status, 401);
});

test("la landing original y las dos rutas nuevas siguen disponibles", async () => {
  const landing = await fetch(origin + "/");
  const survey = await fetch(origin + "/encuesta/");
  const dashboard = await fetch(origin + "/encuesta_dashboard/");
  assert.equal(landing.status, 200);
  assert.equal(survey.status, 200);
  assert.equal(dashboard.status, 200);
  assert.match(await survey.text(), /Tu opinión cuenta/);
});
