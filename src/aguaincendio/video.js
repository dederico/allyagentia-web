import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";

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

function montageFilter(candidateCount, logoIndex, bassIndex, noiseIndex, font) {
  const three = candidateCount === 3;
  const width = three ? 300 : 390;
  const height = three ? 760 : 860;
  const positions = three ? [45, 390, 735] : [120, 570];
  const filters = [
    "color=c=0x05070d:s=1080x1920:d=10:r=24,noise=alls=7:allf=t+u,drawbox=x='-400+90*t':y=0:w=320:h=1920:color=0x1c5b91@0.20:t=fill,drawbox=x='1160-90*t':y=0:w=320:h=1920:color=0xb22b22@0.20:t=fill,vignette=PI/5[bg]",
    `[${logoIndex}:v]scale=430:430:force_original_aspect_ratio=decrease,pad=430:430:(ow-iw)/2:(oh-ih)/2:color=0x241a1a,format=rgba,fade=t=out:st=1.25:d=0.55:alpha=1[intro]`,
    `[${logoIndex}:v]scale=190:190:force_original_aspect_ratio=decrease,pad=190:190:(ow-iw)/2:(oh-ih)/2:color=0x241a1a,format=rgba,fade=t=in:st=1.55:d=0.55:alpha=1,fade=t=out:st=8.55:d=0.5:alpha=1[small]`,
    `[${logoIndex}:v]scale=430:430:force_original_aspect_ratio=decrease,pad=430:430:(ow-iw)/2:(oh-ih)/2:color=0x241a1a,format=rgba,fade=t=in:st=9:d=0.45:alpha=1[outro]`
  ];
  for (let index = 0; index < candidateCount; index += 1) {
    const start = 1.65 + index * 0.25;
    filters.push(`[${index}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},format=rgba,fade=t=in:st=${start}:d=0.6:alpha=1,fade=t=out:st=8.55:d=0.45:alpha=1[c${index}]`);
  }
  filters.push("[bg][intro]overlay=(W-w)/2:250:eval=frame[v1]", "[v1][small]overlay=(W-w)/2:90:eval=frame[v2]");
  let previous = "v2";
  for (let index = 0; index < candidateCount; index += 1) {
    const start = 1.65 + index * 0.25;
    const end = start + 0.8;
    const x = positions[index];
    const y = three ? 650 : 610;
    let xExpression = String(x);
    let yExpression = String(y);
    if (index === 0) xExpression = `if(lt(t,${end}),-${width}+${x + width}*(t-${start})/0.8,${x}+4*sin(2*t))`;
    else if (index === candidateCount - 1) xExpression = `if(lt(t,${end}),1080-${1080 - x}*(t-${start})/0.8,${x}+4*sin(2*t))`;
    else yExpression = `if(lt(t,${end}),1920-${1920 - y}*(t-${start})/0.8,${y}+4*sin(1.7*t))`;
    const next = `v${index + 3}`;
    filters.push(`[${previous}][c${index}]overlay=x='${xExpression}':y='${yExpression}':eval=frame[${next}]`);
    previous = next;
  }
  filters.push(`[${previous}]drawtext=${font}:text='VS':fontcolor=0xef4433:fontsize=112:borderw=3:bordercolor=0x050609:x=(w-text_w)/2:y=500:enable='between(t,1.7,8.9)',drawtext=${font}:text='SONDEO CIUDADANO':fontcolor=0xabb3c2:fontsize=38:x=(w-text_w)/2:y=1510:enable='between(t,1.7,8.9)'[match]`);
  filters.push(`[match][outro]overlay=(W-w)/2:360:eval=frame,drawtext=${font}:text='aguaincendio.mx':fontcolor=0xeadcb9:fontsize=48:x=(w-text_w)/2:y=880:enable='between(t,9,10)'[out]`);
  filters.push(`[${bassIndex}:a]volume=0.12,afade=t=in:st=0:d=0.4,afade=t=out:st=9.4:d=0.6[bass]`);
  filters.push(`[${noiseIndex}:a]highpass=f=120,lowpass=f=1800,volume='if(between(t,1.2,3.2)+between(t,8.3,9.7),0.32,0.05)',afade=t=in:st=0:d=0.3,afade=t=out:st=9.5:d=0.5[whoosh]`);
  filters.push("[bass][whoosh]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-16:LRA=8:TP=-1.5[audio]");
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
      const bassIndex = inputs.length;
      const noiseIndex = bassIndex + 1;
      args.push("-f", "lavfi", "-t", "10", "-i", "sine=frequency=55:sample_rate=48000", "-f", "lavfi", "-t", "10", "-i", "anoisesrc=color=pink:amplitude=0.18:sample_rate=48000");
      args.push("-filter_complex", montageFilter(candidateCount, candidateCount, bassIndex, noiseIndex, await fontOption()), "-map", "[out]", "-map", "[audio]", "-t", "10", "-r", "24", "-c:v", "libx264", "-preset", "fast", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", output);
      await runFfmpeg(args);
      return await fs.readFile(output);
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  }
}
