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
