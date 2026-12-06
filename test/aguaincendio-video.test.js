import assert from "node:assert/strict";
import { test } from "node:test";
import { FallbackVideoClient, MagiVideoClient, shouldUseMagiFallback } from "../src/aguaincendio/video.js";

test("MAGI-2 conserva prompt, referencias y formato y descarga el MP4", async () => {
  const calls = [];
  let upload = 0;
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/v1/assets") && options.method === "POST") {
      upload += 1;
      return new Response(`{"id":9007199254740993${upload}}`);
    }
    if (String(url).endsWith("/v2/generations") && options.method === "POST") {
      const body = JSON.parse(options.body);
      assert.equal(body.model, "magi-2");
      assert.equal(body.parts[0].text, "prompt exacto");
      assert.deepEqual(body.parts.slice(1).map((part) => part.image.assetId), ["90071992547409931", "90071992547409932"]);
      assert.deepEqual({ duration: body.duration, aspectRatio: body.aspectRatio, resolution: body.resolution, generateAudio: body.generateAudio, enhancePrompt: body.enhancePrompt }, { duration: 10, aspectRatio: "9:16", resolution: "1080p", generateAudio: true, enhancePrompt: false });
      return new Response('{"id":90071992547409939}', { status: 202 });
    }
    if (String(url).endsWith("/v2/generations/90071992547409939")) return Response.json({ status: "succeeded", output: { videoUrl: "https://files.example/video.mp4" }, error: null });
    if (String(url) === "https://files.example/video.mp4") return new Response(Buffer.from("magi-video"));
    if (String(url).includes("/v1/assets/") && options.method === "DELETE") return Response.json({ ok: true });
    throw new Error(`Solicitud inesperada: ${url}`);
  };
  const client = new MagiVideoClient({ apiKey: "secret", fetchImpl, sleep: async () => {}, pollIntervalMs: 0 });
  const bytes = await client.generate({ prompt: "prompt exacto", references: [
    { bytes: Buffer.from("one"), mimeType: "image/jpeg" },
    { bytes: Buffer.from("two"), mimeType: "image/png" }
  ] });
  assert.equal(bytes.toString(), "magi-video");
  assert.equal(calls.filter((call) => call.options.method === "DELETE").length, 2);
});

test("usa MAGI-2 ante rechazo explícito de Gemini", async () => {
  let fallbackCalls = 0;
  const client = new FallbackVideoClient({
    primary: { async generate() { throw new Error('Gemini falló (400): {"code":"content_blocked"}'); } },
    fallback: { async generate(input) { fallbackCalls += 1; assert.equal(input.prompt, "mismo prompt"); return Buffer.from("fallback"); } }
  });
  assert.equal((await client.generate({ prompt: "mismo prompt", references: [] })).toString(), "fallback");
  assert.equal(fallbackCalls, 1);
  assert.equal(shouldUseMagiFallback(new Error("Gemini marcó el video como fallido.")), true);
});

test("no duplica generación ante timeout ambiguo de Gemini", async () => {
  let fallbackCalls = 0;
  const client = new FallbackVideoClient({
    primary: { async generate() { throw new Error("Gemini excedió diez minutos."); } },
    fallback: { async generate() { fallbackCalls += 1; return Buffer.from("fallback"); } }
  });
  await assert.rejects(() => client.generate({ prompt: "prompt", references: [] }), /excedió diez minutos/);
  assert.equal(fallbackCalls, 0);
});
