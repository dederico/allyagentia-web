import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { renderFallbackBrandingCards, renderLocalCampaignVideo } from "../src/aguaincendio/video-branding.js";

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

test("el respaldo local produce un MP4 vertical con fotografías originales", async () => {
  const logoBytes = await readFile(new URL("../public/aguaincendio/logo.jpg", import.meta.url));
  const candidateOne = await sharp({ create: { width: 640, height: 900, channels: 3, background: "#a1262f" } }).jpeg().toBuffer();
  const candidateTwo = await sharp({ create: { width: 640, height: 900, channels: 3, background: "#315f88" } }).jpeg().toBuffer();
  const video = await renderLocalCampaignVideo({ references: [
    { bytes: candidateOne, mimeType: "image/jpeg" },
    { bytes: candidateTwo, mimeType: "image/jpeg" },
    { bytes: logoBytes, mimeType: "image/jpeg" }
  ] });

  assert.equal(video.subarray(4, 8).toString(), "ftyp");
  assert.ok(video.length > 100_000);
});
