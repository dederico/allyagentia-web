import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";

function videoOutput(interaction) {
  if (interaction.output_video) return interaction.output_video;
  for (const step of interaction.steps || []) if (step.type === "model_output") {
    const video = (step.content || []).find((item) => item.type === "video"); if (video) return video;
  }
  return null;
}
export class GeminiVideoClient {
  constructor({ apiKey, model }) { this.apiKey = apiKey; this.model = model; }
  async generate({ prompt, references }) {
    const input = references.map((reference) => ({ type: "image", data: reference.bytes.toString("base64"), mime_type: reference.mimeType }));
    input.push({ type: "text", text: prompt });
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(this.apiKey)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: this.model, input, store: true, response_format: { type: "video", aspect_ratio: "9:16", resolution: "1080p", duration: "10s", delivery: "uri" } }) });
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

function extension(mimeType) {
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  return ".jpg";
}

async function fontOption() {
  const candidates = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
  ];
  for (const candidate of candidates) {
    try { await fs.access(candidate); return `fontfile='${candidate}'`; } catch {}
  }
  return "font='Sans'";
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const process = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let errorOutput = "";
    process.stderr.on("data", (chunk) => { errorOutput = `${errorOutput}${chunk}`.slice(-12000); });
    process.on("error", reject);
    process.on("close", (code) => code === 0 ? resolve() : reject(new Error(`FFmpeg falló (${code}): ${errorOutput}`)));
  });
}

function montageFilter(candidateCount, logoIndex, font) {
  const three = candidateCount === 3;
  const width = three ? 210 : 260;
  const height = three ? 460 : 520;
  const paddedWidth = width + 8;
  const paddedHeight = height + 8;
  const positions = three ? [30, 251, 472] : [80, 372];
  const filters = [
    "color=c=0x07080d:s=720x1280:d=10:r=24,noise=alls=4:allf=t+u,drawbox=x='-260+60*t':y=0:w=220:h=1280:color=0x183b68@0.16:t=fill,drawbox=x='780-60*t':y=0:w=220:h=1280:color=0x9b241f@0.16:t=fill[bg]",
    `[${logoIndex}:v]scale=300:300:force_original_aspect_ratio=decrease,pad=300:300:(ow-iw)/2:(oh-ih)/2:color=0x241a1a,format=rgba,fade=t=out:st=1.25:d=0.55:alpha=1[intro]`,
    `[${logoIndex}:v]scale=130:130:force_original_aspect_ratio=decrease,pad=130:130:(ow-iw)/2:(oh-ih)/2:color=0x241a1a,format=rgba,fade=t=in:st=1.55:d=0.55:alpha=1,fade=t=out:st=8.55:d=0.5:alpha=1[small]`,
    `[${logoIndex}:v]scale=300:300:force_original_aspect_ratio=decrease,pad=300:300:(ow-iw)/2:(oh-ih)/2:color=0x241a1a,format=rgba,fade=t=in:st=9:d=0.45:alpha=1[outro]`
  ];
  for (let index = 0; index < candidateCount; index += 1) {
    const start = 1.65 + index * 0.25;
    filters.push(`[${index}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},pad=${paddedWidth}:${paddedHeight}:4:4:color=0xeadcb9,format=rgba,fade=t=in:st=${start}:d=0.6:alpha=1,fade=t=out:st=8.55:d=0.45:alpha=1[c${index}]`);
  }
  filters.push("[bg][intro]overlay=(W-w)/2:170:eval=frame[v1]", "[v1][small]overlay=(W-w)/2:60:eval=frame[v2]");
  let previous = "v2";
  for (let index = 0; index < candidateCount; index += 1) {
    const start = 1.65 + index * 0.25;
    const end = start + 0.8;
    const x = positions[index];
    const y = three ? 430 : 410;
    let xExpression = String(x);
    let yExpression = String(y);
    if (index === 0) xExpression = `if(lt(t,${end}),-${paddedWidth}+${x + paddedWidth}*(t-${start})/0.8,${x})`;
    else if (index === candidateCount - 1) xExpression = `if(lt(t,${end}),720-${720 - x}*(t-${start})/0.8,${x})`;
    else yExpression = `if(lt(t,${end}),1280-${1280 - y}*(t-${start})/0.8,${y})`;
    const next = `v${index + 3}`;
    filters.push(`[${previous}][c${index}]overlay=x='${xExpression}':y='${yExpression}':eval=frame[${next}]`);
    previous = next;
  }
  filters.push(`[${previous}]drawtext=${font}:text='VS':fontcolor=0xef4433:fontsize=78:borderw=2:bordercolor=0x050609:x=(w-text_w)/2:y=325:enable='between(t,1.7,8.9)',drawtext=${font}:text='SONDEO CIUDADANO':fontcolor=0xabb3c2:fontsize=28:x=(w-text_w)/2:y=975:enable='between(t,1.7,8.9)'[match]`);
  filters.push(`[match][outro]overlay=(W-w)/2:240:eval=frame,drawtext=${font}:text='aguaincendio.mx':fontcolor=0xeadcb9:fontsize=34:x=(w-text_w)/2:y=600:enable='between(t,9,10)'[out]`);
  return filters.join(";");
}

export class PhotoMontageVideoClient {
  async generate({ references }) {
    const candidateCount = references.length - 1;
    if (candidateCount < 2 || candidateCount > 3) throw new Error("El montaje requiere dos o tres contendientes y un logo.");
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "aguaincendio-video-"));
    try {
      const inputs = [];
      for (let index = 0; index < references.length; index += 1) {
        const file = path.join(directory, `${index}${extension(references[index].mimeType)}`);
        await fs.writeFile(file, references[index].bytes);
        inputs.push(file);
      }
      const output = path.join(directory, "montage.mp4");
      const args = ["-y", "-hide_banner", "-loglevel", "warning"];
      for (const input of inputs) args.push("-loop", "1", "-framerate", "24", "-t", "10", "-i", input);
      args.push("-filter_complex", montageFilter(candidateCount, candidateCount, await fontOption()), "-map", "[out]", "-t", "10", "-r", "24", "-c:v", "libx264", "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart", output);
      await runFfmpeg(args);
      return await fs.readFile(output);
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  }
}
