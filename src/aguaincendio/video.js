import { createFalClient } from "@fal-ai/client";
import { brandFallbackVideo, renderLocalCampaignVideo } from "./video-branding.js";

function videoOutput(interaction) {
  if (interaction.output_video) return interaction.output_video;
  for (const step of interaction.steps || []) {
    if (step.type !== "model_output") continue;
    const video = (step.content || []).find((item) => item.type === "video");
    if (video) return video;
  }
  return null;
}

export class GeminiVideoClient {
  constructor({ apiKey, model }) {
    this.apiKey = apiKey;
    this.model = model;
    this.providerName = "Gemini";
  }

  async generate({ prompt, references }) {
    const input = references.map((reference) => ({
      type: "image",
      data: reference.bytes.toString("base64"),
      mime_type: reference.mimeType
    }));
    input.push({ type: "text", text: prompt });

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(this.apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        input,
        store: true,
        response_format: {
          type: "video",
          aspect_ratio: "9:16",
          resolution: "1080p",
          duration: "10s",
          delivery: "uri"
        }
      })
    });
    if (!response.ok) throw new Error(`Gemini falló (${response.status}): ${await response.text()}`);

    const output = videoOutput(await response.json());
    if (!output) throw new Error("Gemini no devolvió video.");
    if (output.data) return Buffer.from(output.data, "base64");

    const fileId = output.uri?.match(/files\/([^/:?]+)/)?.[1];
    if (!fileId) throw new Error("Gemini no devolvió un archivo descargable.");
    for (let attempt = 0; attempt < 120; attempt += 1) {
      const stateResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/files/${fileId}?key=${encodeURIComponent(this.apiKey)}`);
      if (!stateResponse.ok) throw new Error(`Gemini file status falló (${stateResponse.status}).`);
      const state = await stateResponse.json();
      if (state.state === "ACTIVE") break;
      if (state.state === "FAILED") throw new Error("Gemini marcó el video como fallido.");
      if (attempt === 119) throw new Error("Gemini excedió diez minutos.");
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }

    const download = await fetch(`https://generativelanguage.googleapis.com/v1beta/files/${fileId}:download?alt=media&key=${encodeURIComponent(this.apiKey)}`);
    if (!download.ok) throw new Error(`Gemini download falló (${download.status}).`);
    return Buffer.from(await download.arrayBuffer());
  }
}

function exactId(text, label) {
  const match = String(text).match(/"id"\s*:\s*(?:"(\d+)"|(\d+))/);
  const id = match?.[1] || match?.[2];
  if (!id) throw new Error(`MAGI-2 no devolvió ${label}.`);
  return id;
}

function imageExtension(mimeType) {
  return ({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/bmp": "bmp",
    "image/tiff": "tiff",
    "image/heic": "heic",
    "image/heif": "heif"
  })[mimeType] || "jpg";
}

async function apiError(label, response) {
  const body = (await response.text()).slice(0, 2000);
  return new Error(`MAGI-2 ${label} (${response.status}): ${body}`);
}

function isFalProvider(baseUrl, model) {
  try {
    const hostname = new URL(baseUrl).hostname;
    if (["fal.ai", "fal.run"].some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) return true;
  } catch {}
  return String(model).startsWith("fal-ai/") || String(model).startsWith("kling/");
}

function mappedPeople(candidateCount) {
  const people = Array.from({ length: candidateCount }, (_, index) => `@Element${index + 1}`);
  return people.length === 2
    ? `${people[0]} and ${people[1]}`
    : `${people.slice(0, -1).join(", ")}, and ${people.at(-1)}`;
}

function equalPlaneInstruction(candidateCount) {
  if (candidateCount !== 3) return "";
  return "Place @Element1, @Element2, and @Element3 in one straight horizontal row on exactly the same depth plane, baseline, and camera distance. Give them identical head height, body scale, crop, lighting, sharpness, and visual prominence, with a clearly visible gap between every silhouette. No adult may overlap, cover, occlude, touch, stand in front of, stand behind, appear closer than, or appear larger than another. Do not use a triangular, staggered, layered, stacked, or foreground/background arrangement. The center adult must not be pushed forward or enlarged. Keep the camera perpendicular to the row and never zoom toward or favor one adult.";
}

function klingImagePrompt(candidateCount) {
  const people = mappedPeople(candidateCount);
  return `Reference mapping: ${people} are the adults, in the same order as the reference images. Create a 10-second vertical cinematic sports-broadcast versus presentation featuring those ${candidateCount} adults with equal size, lighting, camera attention, and visual prominence. ${equalPlaneInstruction(candidateCount)} Preserve every person's facial features, identity, skin tone, hairstyle, clothing cues, and overall appearance. Do not merge, swap, beautify, age, caricature, or alter any face. Use a dramatic dark arena, subtle smoke, metallic particles, cinematic spotlights, smooth camera movement, professional transitions, and cinematic sound design. Keep every person stationary and neutral, with no physical confrontation, aggressive gestures, weapons, symbols, endorsements, spoken dialogue, or depiction of results. Do not display, infer, mention, pronounce, or add any person's name. Do not generate any logo, brand mark, readable text, button, caption, or VS symbol; exact branding and typography will be added after generation. Vertical 9:16, realistic photography, high production quality.`;
}

function klingVideoPrompt(candidateCount) {
  const people = mappedPeople(candidateCount);
  return `Use @Video1 as the exact master reference for pacing, camera movement, adult motion, dramatic arena look, lighting, transitions, cinematic sound design, and total duration. Replace the adults in @Video1, from left to right, with ${people}, in the same order as the reference images. ${equalPlaneInstruction(candidateCount)} Preserve every referenced person's facial features, identity, skin tone, hairstyle, clothing cues, and overall appearance. Keep equal size, lighting, camera attention, and visual prominence. Do not merge, swap, beautify, age, caricature, or alter any face. Keep the presentation neutral, with no physical confrontation, aggressive gestures, weapons, endorsements, spoken dialogue, or depiction of results. Do not display, infer, mention, pronounce, or add any person's name. Do not reproduce or generate any logo, brand mark, readable text, button, caption, or VS symbol from the reference video; exact branding and typography will be added after generation. Vertical 9:16, realistic photography, high production quality.`;
}

function klingVideoModel(model) {
  if (String(model).includes("/video-to-video/reference")) return model;
  if (String(model).endsWith("/reference-to-video")) return String(model).replace(/\/reference-to-video$/, "/video-to-video/reference");
  return null;
}

function falErrorDetail(error) {
  const fields = error?.fieldErrors || error?.body?.detail || error?.body;
  return [
    String(error?.message || error),
    error?.status ? `status=${error.status}` : "",
    error?.requestId ? `request=${error.requestId}` : "",
    fields ? `detail=${JSON.stringify(fields)}` : ""
  ].filter(Boolean).join("; ");
}

export class MagiVideoClient {
  constructor({ apiKey, baseUrl = "https://api.sand.ai", model = "magi-2", fetchImpl = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), pollIntervalMs = 10_000, maxPolls = 120, falClient = null, masterVideoUrls = {}, brandVideo = brandFallbackVideo }) {
    this.apiKey = apiKey;
    this.baseUrl = String(baseUrl).replace(/\/$/, "");
    this.model = model;
    this.fetch = fetchImpl;
    this.sleep = sleep;
    this.pollIntervalMs = pollIntervalMs;
    this.maxPolls = maxPolls;
    this.isFal = isFalProvider(this.baseUrl, this.model);
    this.providerName = this.isFal ? "fal.ai/Kling" : "MAGI-2";
    this.fal = this.isFal ? falClient || createFalClient({ credentials: apiKey }) : null;
    this.masterVideoUrls = masterVideoUrls;
    this.brandVideo = brandVideo;
  }

  async generate({ prompt, references }) {
    if (this.isFal) return this.#generateWithFal({ prompt, references });

    const assetIds = [];
    try {
      for (const [index, reference] of references.entries()) {
        const form = new FormData();
        const filename = `reference-${index + 1}.${imageExtension(reference.mimeType)}`;
        form.append("file", new Blob([reference.bytes], { type: reference.mimeType }), filename);
        const response = await this.fetch(`${this.baseUrl}/v1/assets`, {
          method: "POST",
          headers: { Authorization: `Bearer ${this.apiKey}` },
          body: form
        });
        if (!response.ok) throw await apiError("upload falló", response);
        assetIds.push(exactId(await response.text(), "el ID del recurso"));
      }

      const response = await this.fetch(`${this.baseUrl}/v2/generations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          parts: [
            { type: "text", text: prompt },
            ...assetIds.map((assetId) => ({ type: "reference_image", image: { assetId } }))
          ],
          duration: 10,
          aspectRatio: "9:16",
          resolution: "1080p",
          generateAudio: true,
          enhancePrompt: false
        })
      });
      if (!response.ok) throw await apiError("falló", response);
      const generationId = exactId(await response.text(), "el ID de generación");

      for (let attempt = 0; attempt < this.maxPolls; attempt += 1) {
        if (attempt) await this.sleep(this.pollIntervalMs);
        const statusResponse = await this.fetch(`${this.baseUrl}/v2/generations/${generationId}`, {
          headers: { Authorization: `Bearer ${this.apiKey}` }
        });
        if (!statusResponse.ok) throw await apiError("status falló", statusResponse);
        const state = await statusResponse.json();
        if (state.status === "failed" || state.status === "canceled") {
          throw new Error(`MAGI-2 marcó el video como ${state.status}: ${state.error?.message || state.error?.code || "sin detalle"}`);
        }
        if (state.status !== "succeeded") continue;
        const videoUrl = state.output?.videoUrl;
        if (!videoUrl) throw new Error("MAGI-2 terminó sin un video descargable.");
        const download = await this.fetch(videoUrl);
        if (!download.ok) throw await apiError("download falló", download);
        return Buffer.from(await download.arrayBuffer());
      }
      throw new Error("MAGI-2 excedió veinte minutos.");
    } finally {
      await Promise.allSettled(assetIds.map(async (assetId) => {
        const response = await this.fetch(`${this.baseUrl}/v1/assets/${assetId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${this.apiKey}` }
        });
        if (!response.ok) console.warn("aguaincendio_magi_asset_cleanup_failed", { assetId, status: response.status });
      }));
    }
  }

  async #generateWithFal({ prompt, references }) {
    if (references.length < 3) throw new Error("Kling requiere al menos dos personas y el logo de AguaIncendio.");
    const candidateCount = references.length - 1;
    if (candidateCount > 4) throw new Error("Kling admite un máximo de cuatro personas en esta plantilla.");

    try {
      const urls = [];
      for (const reference of references.slice(0, -1)) {
        urls.push(await this.fal.storage.upload(new Blob([reference.bytes], { type: reference.mimeType })));
      }
      const elements = urls.map((url) => ({
        frontal_image_url: url,
        reference_image_urls: [url]
      }));
      const masterVideoUrl = this.masterVideoUrls[candidateCount] || this.masterVideoUrls[String(candidateCount)];
      const videoModel = masterVideoUrl ? klingVideoModel(this.model) : null;
      const model = videoModel || this.model;
      const input = videoModel ? {
        prompt: klingVideoPrompt(candidateCount),
        video_url: masterVideoUrl,
        elements,
        keep_audio: true,
        duration: "10",
        shot_type: "customize",
        aspect_ratio: "9:16",
        enable_safety_checker: true
      } : {
        prompt: klingImagePrompt(candidateCount),
        elements,
        generate_audio: true,
        duration: "10",
        shot_type: "intelligent",
        aspect_ratio: "9:16",
        enable_safety_checker: true
      };
      const result = await this.fal.subscribe(model, {
        input: {
          ...input
        },
        logs: true
      });
      const videoUrl = result?.data?.video?.url;
      if (!videoUrl) throw new Error("Kling terminó sin un video descargable.");
      const download = await this.fetch(videoUrl);
      if (!download.ok) throw new Error(`Kling download falló (${download.status}): ${(await download.text()).slice(0, 2000)}`);
      return await this.brandVideo({
        videoBytes: Buffer.from(await download.arrayBuffer()),
        logoBytes: references.at(-1).bytes
      });
    } catch (error) {
      if (String(error?.message || error).startsWith("Kling ")) throw error;
      throw new Error(`Kling/fal.ai falló: ${falErrorDetail(error)}`, { cause: error });
    }
  }
}

export function shouldUseMagiFallback(error) {
  const message = String(error?.message || error);
  return /^Gemini falló \(\d+\):/.test(message) || message === "Gemini marcó el video como fallido.";
}

export class FallbackVideoClient {
  constructor({ primary, fallback, shouldFallback = shouldUseMagiFallback }) {
    this.primary = primary;
    this.fallback = fallback;
    this.shouldFallback = shouldFallback;
    this.providerName = fallback.providerName || "respaldo configurado";
  }
  async generate(input) {
    try {
      return await this.primary.generate(input);
    } catch (error) {
      if (!this.shouldFallback(error, input)) throw error;
      console.warn("aguaincendio_video_fallback", { from: this.primary.providerName || "proveedor principal", to: this.fallback.providerName || "respaldo configurado", reason: String(error.message || error).slice(0, 500) });
      return this.fallback.generate(input);
    }
  }
}

export class CampaignVideoRouter {
  constructor({ defaultClient, campaignClients = {} }) {
    this.defaultClient = defaultClient;
    this.campaignClients = campaignClients;
    this.providerName = defaultClient?.providerName || "proveedor configurado";
  }

  async generate(input) {
    const client = this.campaignClients[input?.slug] || this.defaultClient;
    if (!client) throw new Error("No hay un generador de video configurado para esta campaña.");
    return client.generate(input);
  }
}

export class LocalCampaignVideoClient {
  constructor({ renderer = renderLocalCampaignVideo } = {}) {
    this.renderer = renderer;
    this.providerName = "montaje local seguro";
  }

  async generate({ references }) {
    return this.renderer({ references });
  }
}
