import assert from "node:assert/strict";
import { test } from "node:test";
import { CampaignVideoRouter, FallbackVideoClient, LocalCampaignVideoClient, MagiVideoClient, shouldUseMagiFallback } from "../src/aguaincendio/video.js";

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

test("Kling O3 conserva referencias separadas y aplica branding solo al fallback", async () => {
  const uploads = [];
  let request = null;
  let branded = null;
  const falClient = {
    storage: {
      async upload(blob) {
        uploads.push(blob);
        return `https://fal.storage/reference-${uploads.length}.png`;
      }
    },
    async subscribe(model, options) {
      request = { model, options };
      return { data: { video: { url: "https://files.example/kling.mp4" } }, requestId: "request-1" };
    }
  };
  const fetchImpl = async (url) => {
    assert.equal(String(url), "https://files.example/kling.mp4");
    return new Response(Buffer.from("kling-video"));
  };
  const client = new MagiVideoClient({
    apiKey: "fal-secret",
    baseUrl: "https://fal.run",
    model: "fal-ai/kling-video/o3/standard/reference-to-video",
    fetchImpl,
    falClient,
    brandVideo: async (input) => {
      branded = input;
      return Buffer.from("branded-kling-video");
    }
  });
  const prompt = "Create a video featuring the 2 adults shown in the first 2 reference images. Use reference image 3 only as the AguaIncendio brand logo. Do not display any person's name.";
  const bytes = await client.generate({ prompt, references: [
    { bytes: Buffer.from("candidate-one"), mimeType: "image/jpeg" },
    { bytes: Buffer.from("candidate-two"), mimeType: "image/png" },
    { bytes: Buffer.from("logo"), mimeType: "image/png" }
  ] });

  assert.equal(bytes.toString(), "branded-kling-video");
  assert.equal(client.providerName, "fal.ai/Kling");
  assert.equal(uploads.length, 2);
  assert.equal(request.model, "fal-ai/kling-video/o3/standard/reference-to-video");
  assert.deepEqual(request.options.input.elements, [
    {
      frontal_image_url: "https://fal.storage/reference-1.png",
      reference_image_urls: ["https://fal.storage/reference-1.png"]
    },
    {
      frontal_image_url: "https://fal.storage/reference-2.png",
      reference_image_urls: ["https://fal.storage/reference-2.png"]
    }
  ]);
  assert.match(request.options.input.prompt, /@Element1 and @Element2/);
  assert.match(request.options.input.prompt, /Do not generate any logo/);
  assert.doesNotMatch(request.options.input.prompt, /Create a video featuring/);
  assert.equal("image_urls" in request.options.input, false);
  assert.equal(branded.videoBytes.toString(), "kling-video");
  assert.equal(branded.logoBytes.toString(), "logo");
  assert.deepEqual({
    generateAudio: request.options.input.generate_audio,
    duration: request.options.input.duration,
    shotType: request.options.input.shot_type,
    aspectRatio: request.options.input.aspect_ratio,
    safety: request.options.input.enable_safety_checker
  }, {
    generateAudio: true,
    duration: "10",
    shotType: "intelligent",
    aspectRatio: "9:16",
    safety: true
  });
});

test("Kling O3 usa Monterrey como master V2V para dos personas y conserva su audio", async () => {
  const uploads = [];
  let request = null;
  let branded = null;
  const falClient = {
    storage: {
      async upload(blob) {
        uploads.push(blob);
        return `https://fal.storage/candidate-${uploads.length}.png`;
      }
    },
    async subscribe(model, options) {
      request = { model, options };
      return { data: { video: { url: "https://files.example/master-kling.mp4" } } };
    }
  };
  const client = new MagiVideoClient({
    apiKey: "fal-secret",
    baseUrl: "https://fal.run",
    model: "fal-ai/kling-video/o3/standard/reference-to-video",
    falClient,
    fetchImpl: async () => new Response(Buffer.from("generated-from-master")),
    masterVideoUrls: {
      2: "https://aguaincendio.mx/api/aguaincendio/campaigns/monterrey/video"
    },
    brandVideo: async (input) => {
      branded = input;
      return Buffer.from("final-master-video");
    }
  });

  const bytes = await client.generate({
    prompt: "This primary Gemini prompt is intentionally not sent to Kling.",
    references: [
      { bytes: Buffer.from("candidate-one"), mimeType: "image/jpeg" },
      { bytes: Buffer.from("candidate-two"), mimeType: "image/png" },
      { bytes: Buffer.from("exact-logo"), mimeType: "image/png" }
    ]
  });

  assert.equal(bytes.toString(), "final-master-video");
  assert.equal(uploads.length, 2);
  assert.equal(request.model, "fal-ai/kling-video/o3/standard/video-to-video/reference");
  assert.equal(request.options.input.video_url, "https://aguaincendio.mx/api/aguaincendio/campaigns/monterrey/video");
  assert.equal(request.options.input.keep_audio, true);
  assert.equal(request.options.input.duration, "10");
  assert.equal(request.options.input.shot_type, "customize");
  assert.equal(request.options.input.aspect_ratio, "9:16");
  assert.equal("generate_audio" in request.options.input, false);
  assert.equal("image_urls" in request.options.input, false);
  assert.match(request.options.input.prompt, /@Video1 as the exact master reference/);
  assert.match(request.options.input.prompt, /@Element1 and @Element2/);
  assert.match(request.options.input.prompt, /Do not reproduce or generate any logo/);
  assert.doesNotMatch(request.options.input.prompt, /Monterrey|Mariana|Héctor|Félix/);
  assert.equal(branded.videoBytes.toString(), "generated-from-master");
  assert.equal(branded.logoBytes.toString(), "exact-logo");
});

test("Kling O3 mantiene a tres personas en el mismo plano sin superposición", async () => {
  let request = null;
  let upload = 0;
  const falClient = {
    storage: {
      async upload() {
        upload += 1;
        return `https://fal.storage/person-${upload}.png`;
      }
    },
    async subscribe(model, options) {
      request = { model, options };
      return { data: { video: { url: "https://files.example/three-people.mp4" } } };
    }
  };
  const client = new MagiVideoClient({
    apiKey: "fal-secret",
    baseUrl: "https://fal.run",
    model: "fal-ai/kling-video/o3/standard/reference-to-video",
    falClient,
    fetchImpl: async () => new Response(Buffer.from("three-people-video")),
    masterVideoUrls: { 3: "https://aguaincendio.mx/api/aguaincendio/campaigns/gubernatura/video" },
    brandVideo: async () => Buffer.from("branded-three-people-video")
  });

  await client.generate({
    prompt: "prompt de tres personas",
    references: [
      { bytes: Buffer.from("one"), mimeType: "image/png" },
      { bytes: Buffer.from("two"), mimeType: "image/png" },
      { bytes: Buffer.from("three"), mimeType: "image/png" },
      { bytes: Buffer.from("logo"), mimeType: "image/png" }
    ]
  });

  assert.equal(request.options.input.elements.length, 3);
  assert.match(request.options.input.prompt, /one straight horizontal row/);
  assert.match(request.options.input.prompt, /same depth plane, baseline, and camera distance/);
  assert.match(request.options.input.prompt, /No adult may overlap, cover, occlude/);
  assert.match(request.options.input.prompt, /center adult must not be pushed forward or enlarged/);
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

test("el respaldo terminal genera un montaje local ante cualquier fallo externo", async () => {
  let localInput = null;
  const local = new LocalCampaignVideoClient({ renderer: async (input) => {
    localInput = input;
    return Buffer.from("local-video");
  } });
  const client = new FallbackVideoClient({
    primary: { providerName: "proveedor externo", async generate() { throw new Error("rechazo definitivo"); } },
    fallback: local,
    shouldFallback: () => true
  });
  const references = [{ bytes: Buffer.from("candidate") }];
  assert.equal((await client.generate({ prompt: "neutral", references })).toString(), "local-video");
  assert.deepEqual(localInput.references, references);
  assert.equal(local.providerName, "montaje local seguro");
});

test("Ciénega usa directamente el montaje local y las demás campañas conservan el generador externo", async () => {
  let localCalls = 0, externalCalls = 0;
  const client = new CampaignVideoRouter({
    defaultClient: { async generate() { externalCalls += 1; return Buffer.from("external-video"); } },
    campaignClients: {
      "cienega-de-flores": { async generate() { localCalls += 1; return Buffer.from("cienega-local"); } }
    }
  });

  const cienega = await client.generate({ slug: "cienega-de-flores", references: [] });
  assert.equal(cienega.toString(), "cienega-local");
  const other = await client.generate({ slug: "otra-campana", references: [] });
  assert.equal(other.toString(), "external-video");
  assert.equal(localCalls, 1);
  assert.equal(externalCalls, 1);
});
