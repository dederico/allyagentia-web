import assert from "node:assert/strict";
import { test } from "node:test";
import { detectTrafficSource } from "../public/aguaincendio/survey.js";

test("prioriza etiquetas src y utm_source de las redes soportadas", () => {
  assert.equal(detectTrafficSource({ search: "?src=fb" }), "facebook");
  assert.equal(detectTrafficSource({ search: "?utm_source=Instagram" }), "instagram");
  assert.equal(detectTrafficSource({ search: "?utm_source=tiktok" }), "tiktok");
  assert.equal(detectTrafficSource({ search: "?src=wa" }), "whatsapp");
  assert.equal(detectTrafficSource({ search: "?src=twitter" }), "x");
});

test("reconoce la red por el dominio referente cuando no hay etiqueta", () => {
  assert.equal(detectTrafficSource({ referrer: "https://l.facebook.com/l.php?u=https://aguaincendio.mx" }), "facebook");
  assert.equal(detectTrafficSource({ referrer: "https://www.instagram.com/" }), "instagram");
  assert.equal(detectTrafficSource({ referrer: "https://www.tiktok.com/" }), "tiktok");
  assert.equal(detectTrafficSource({ referrer: "https://t.co/example" }), "x");
});

test("conserva direct y unknown cuando no existe evidencia suficiente", () => {
  assert.equal(detectTrafficSource(), "direct");
  assert.equal(detectTrafficSource({ referrer: "https://example.com/" }), "unknown");
  assert.equal(detectTrafficSource({ search: "?utm_source=red-nueva" }), "unknown");
});
