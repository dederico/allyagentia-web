import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import {
  clearSessionCookie,
  createSessionToken,
  hasTrustedOrigin,
  requireAdmin,
  sessionCookie,
  verifyPassword
} from "./auth.js";
import { toCsv } from "./csv.js";
import { globalRateLimit } from "./rate-limit.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SOURCES = new Set(["facebook", "instagram", "x", "tiktok", "whatsapp", "direct", "unknown"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function exactKeys(body, expected) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const keys = Object.keys(body).sort();
  return keys.length === expected.length && keys.every((key, index) => key === [...expected].sort()[index]);
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function sendCsv(response, filename, rows) {
  response.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store"
  });
  response.send("\ufeff" + toCsv(rows));
}

export function createApp({ config, store }) {
  const app = express();
  app.disable("x-powered-by");
  if (config.production) app.set("trust proxy", 1);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // La landing histórica contiene CSS/JS inline. Se conserva intacta durante
        // la migración de Static Site a Web Service; las rutas nuevas usan archivos externos.
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    referrerPolicy: { policy: "no-referrer" }
  }));
  app.use(express.json({ limit: "8kb", strict: true }));

  app.get("/health", async (_request, response) => {
    response.json({ ok: true, storage: store.kind });
  });

  app.get("/api/surveys/current", async (_request, response, next) => {
    try {
      const survey = await store.getCurrentSurvey();
      if (!survey) return response.status(404).json({ error: "No hay una encuesta activa." });
      response.set("Cache-Control", "no-store").json(survey);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/traffic", globalRateLimit({ capacity: 300, windowMs: 60_000 }), async (request, response, next) => {
    try {
      if (!exactKeys(request.body, ["source"]) || !SOURCES.has(request.body.source)) {
        return response.status(400).json({ error: "Fuente no válida." });
      }
      await store.incrementTraffic(request.body.source, todayUtc());
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/responses", globalRateLimit({ capacity: 120, windowMs: 60_000 }), async (request, response, next) => {
    try {
      if (!exactKeys(request.body, ["surveyId", "optionId"]) ||
          !UUID.test(request.body.surveyId || "") || !UUID.test(request.body.optionId || "")) {
        return response.status(400).json({ error: "Respuesta no válida." });
      }
      const accepted = await store.incrementResponse(request.body.surveyId, request.body.optionId);
      if (!accepted) return response.status(400).json({ error: "La encuesta u opción no está activa." });
      response.status(201).json({ accepted: true });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/login", globalRateLimit({ capacity: 12, windowMs: 5 * 60_000 }), (request, response) => {
    if (!hasTrustedOrigin(request, config)) return response.status(403).json({ error: "Origen no permitido." });
    if (!exactKeys(request.body, ["password"]) || typeof request.body.password !== "string") {
      return response.status(400).json({ error: "Credenciales no válidas." });
    }
    if (!config.adminPasswordHash || !config.sessionSecret) {
      return response.status(503).json({ error: "El acceso administrativo no está configurado." });
    }
    if (!verifyPassword(request.body.password, config.adminPasswordHash)) {
      return response.status(401).json({ error: "Credenciales no válidas." });
    }
    const token = createSessionToken(config.sessionSecret, config.sessionHours);
    response.set("Set-Cookie", sessionCookie(token, config));
    response.json({ authenticated: true });
  });

  const admin = requireAdmin(config);

  app.post("/api/admin/logout", admin, (request, response) => {
    if (!hasTrustedOrigin(request, config)) return response.status(403).json({ error: "Origen no permitido." });
    response.set("Set-Cookie", clearSessionCookie(config));
    response.status(204).end();
  });

  app.get("/api/admin/summary", admin, async (_request, response, next) => {
    try {
      const summary = await store.getSummary();
      if (!summary) return response.status(404).json({ error: "No hay una encuesta activa." });
      response.set("Cache-Control", "no-store").json(summary);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/export/results.csv", admin, async (_request, response, next) => {
    try {
      const summary = await store.getSummary();
      if (!summary) return response.status(404).json({ error: "No hay una encuesta activa." });
      sendCsv(response, "resultados-encuesta.csv", [
        ["opcion", "respuestas", "porcentaje"],
        ...summary.responseOptions.map((option) => [option.label, option.count, option.percentage])
      ]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/export/traffic.csv", admin, async (_request, response, next) => {
    try {
      const summary = await store.getSummary();
      if (!summary) return response.status(404).json({ error: "No hay una encuesta activa." });
      sendCsv(response, "trafico-encuesta.csv", [
        ["fuente", "visitas_agregadas"],
        ...summary.trafficBySource.map((item) => [item.source, item.count]),
        [],
        ["fecha", "visitas_agregadas"],
        ...summary.dailyTraffic.map((item) => [item.day, item.count])
      ]);
    } catch (error) {
      next(error);
    }
  });

  app.use(express.static(path.join(ROOT, "public"), {
    extensions: ["html"],
    index: "index.html",
    maxAge: config.production ? "1h" : 0
  }));

  app.use((error, _request, response, _next) => {
    console.error("request_failed", { name: error.name, message: error.message });
    if (error.type === "entity.too.large") return response.status(413).json({ error: "Solicitud demasiado grande." });
    response.status(500).json({ error: "Ocurrió un error interno." });
  });

  return app;
}
