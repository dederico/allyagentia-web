import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { renderFallbackBrandingCards } from "../src/aguaincendio/video-branding.js";

test("el fallback renderiza intro, VS y CTA exactos en formato vertical", async () => {
  const logoBytes = await readFile(new URL("../public/aguaincendio/logo.jpg", import.meta.url));
  const cards = await renderFallbackBrandingCards(logoBytes);

  for (const card of [cards.intro, cards.versus, cards.endCard]) {
    const metadata = await sharp(card).metadata();
    assert.equal(metadata.width, 1080);
    assert.equal(metadata.height, 1920);
    assert.equal(metadata.format, "png");
  }

  assert.ok(cards.intro.length > 10_000);
  assert.ok(cards.versus.length > 10_000);
  assert.ok(cards.endCard.length > 10_000);
});
