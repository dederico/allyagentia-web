import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { renderCampaignOg } from "../src/aguaincendio/og-image.js";

const portrait = Buffer.from(`<svg width="100" height="200" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="20" fill="#ff0000"/>
  <rect y="20" width="100" height="180" fill="#0000ff"/>
</svg>`);
const companion = Buffer.from(`<svg width="100" height="200" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="200" fill="#00ff00"/>
</svg>`);
const logo = Buffer.from(`<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" fill="#111111"/>
</svg>`);

test("conserva la parte superior de los retratos con encuadre corregido", async () => {
  for (const key of ["itzel-castillo", "jose-luis-garza", "mario-salinas"]) {
    const bytes = await renderCampaignOg({
      campaign: {
        candidates: [{ key, name: "Retrato corregido" }, { key: "acompanante", name: "Acompañante" }],
        content: { h1: "Careo de prueba" }
      },
      references: [{ bytes: portrait }, { bytes: companion }, { bytes: logo }]
    });
    const pixel = await sharp(bytes).extract({ left: 400, top: 250, width: 1, height: 1 }).raw().toBuffer();
    assert.ok(pixel[0] > 200, `${key} debe conservar la franja superior`);
    assert.ok(pixel[2] < 80, `${key} no debe comenzar con la zona inferior del retrato`);
  }
});
