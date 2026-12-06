import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import sharp from "sharp";

const execFileAsync = promisify(execFile);
const WIDTH = 1080;
const HEIGHT = 1920;

function backgroundSvg() {
  return Buffer.from(`<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="glow" cx="50%" cy="45%" r="70%">
        <stop offset="0" stop-color="#172334"/>
        <stop offset="0.55" stop-color="#090d14"/>
        <stop offset="1" stop-color="#020305"/>
      </radialGradient>
      <linearGradient id="red" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff4538"/>
        <stop offset="1" stop-color="#c9161d"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000" flood-opacity="0.75"/>
      </filter>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>
    <circle cx="540" cy="790" r="430" fill="none" stroke="#f53b32" stroke-width="2" opacity="0.16"/>
    <circle cx="540" cy="790" r="350" fill="none" stroke="#5fa5d6" stroke-width="2" opacity="0.12"/>
    <path d="M0 1420 L1080 1020 L1080 1920 L0 1920Z" fill="#05070a" opacity="0.75"/>
  </svg>`);
}

async function fittedLogo(logoBytes, size) {
  return sharp(logoBytes)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

export async function renderFallbackBrandingCards(logoBytes) {
  const introLogo = await fittedLogo(logoBytes, 430);
  const endLogo = await fittedLogo(logoBytes, 320);
  const background = backgroundSvg();

  const intro = await sharp(background)
    .composite([
      { input: introLogo, left: 325, top: 575 },
      { input: Buffer.from(`<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <text x="540" y="1100" fill="#f7f4ee" font-family="Arial, Helvetica, sans-serif" font-size="66" font-weight="800" text-anchor="middle" letter-spacing="8">AGUAINCENDIO</text>
      </svg>`), left: 0, top: 0 }
    ])
    .png()
    .toBuffer();

  const versus = await sharp({
    create: { width: WIDTH, height: HEIGHT, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  }).composite([{
    input: Buffer.from(`<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff"/>
          <stop offset="0.48" stop-color="#aeb9c5"/>
          <stop offset="1" stop-color="#5a6673"/>
        </linearGradient>
        <filter id="vsShadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="8" stdDeviation="9" flood-color="#000" flood-opacity="0.9"/>
          <feDropShadow dx="0" dy="0" stdDeviation="10" flood-color="#ef3029" flood-opacity="0.65"/>
        </filter>
      </defs>
      <rect x="397" y="815" width="286" height="220" rx="48" fill="#05070a" fill-opacity="0.92" stroke="#ef3029" stroke-width="3"/>
      <text x="540" y="968" fill="url(#steel)" stroke="#202730" stroke-width="3" paint-order="stroke" font-family="Arial Black, Arial, Helvetica, sans-serif" font-size="132" font-style="italic" font-weight="900" text-anchor="middle" filter="url(#vsShadow)">VS</text>
    </svg>`),
    left: 0,
    top: 0
  }]).png().toBuffer();

  const endCard = await sharp(background)
    .composite([
      { input: endLogo, left: 380, top: 350 },
      { input: Buffer.from(`<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="button" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ff4b3e"/>
            <stop offset="1" stop-color="#c9151d"/>
          </linearGradient>
          <filter id="buttonShadow" x="-30%" y="-50%" width="160%" height="200%">
            <feDropShadow dx="0" dy="20" stdDeviation="22" flood-color="#000" flood-opacity="0.75"/>
          </filter>
        </defs>
        <text x="540" y="780" fill="#f7f4ee" font-family="Arial, Helvetica, sans-serif" font-size="60" font-weight="800" text-anchor="middle" letter-spacing="7">AGUAINCENDIO</text>
        <rect x="140" y="1015" width="800" height="245" rx="122" fill="url(#button)" filter="url(#buttonShadow)"/>
        <rect x="144" y="1019" width="792" height="237" rx="118" fill="none" stroke="#ff766d" stroke-width="3" opacity="0.85"/>
        <text x="540" y="1170" fill="#ffffff" font-family="Arial Black, Arial, Helvetica, sans-serif" font-size="86" font-weight="900" text-anchor="middle">¡VOTA AQUÍ!</text>
      </svg>`), left: 0, top: 0 }
    ])
    .png()
    .toBuffer();

  return { intro, versus, endCard };
}

export async function brandFallbackVideo({ videoBytes, logoBytes }) {
  if (!ffmpegPath) throw new Error("No se encontró FFmpeg para terminar el fallback de video.");
  const directory = await mkdtemp(path.join(tmpdir(), "aguaincendio-fallback-"));
  const inputPath = path.join(directory, "generated.mp4");
  const introPath = path.join(directory, "intro.png");
  const versusPath = path.join(directory, "versus.png");
  const endPath = path.join(directory, "end.png");
  const outputPath = path.join(directory, "final.mp4");

  try {
    const cards = await renderFallbackBrandingCards(logoBytes);
    await Promise.all([
      writeFile(inputPath, videoBytes),
      writeFile(introPath, cards.intro),
      writeFile(versusPath, cards.versus),
      writeFile(endPath, cards.endCard)
    ]);

    const filter = [
      `[0:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:black,fps=30,trim=duration=8,setpts=PTS-STARTPTS[base]`,
      "[1:v]format=rgba[intro]",
      "[2:v]format=rgba[versus]",
      "[base][intro]overlay=0:0:enable='between(t,0,1.45)':shortest=1[with_intro]",
      "[with_intro][versus]overlay=0:0:enable='between(t,1.45,7.95)':shortest=1[main]",
      `[3:v]scale=${WIDTH}:${HEIGHT},fps=30,trim=duration=2,setpts=PTS-STARTPTS[end]`,
      "[main][end]concat=n=2:v=1:a=0[video]"
    ].join(";");

    await execFileAsync(ffmpegPath, [
      "-y",
      "-i", inputPath,
      "-loop", "1", "-framerate", "30", "-t", "10", "-i", introPath,
      "-loop", "1", "-framerate", "30", "-t", "10", "-i", versusPath,
      "-loop", "1", "-framerate", "30", "-t", "2", "-i", endPath,
      "-filter_complex", filter,
      "-map", "[video]",
      "-map", "0:a?",
      "-t", "10",
      "-c:v", "libx264",
      "-preset", "medium",
      "-crf", "18",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", "192k",
      "-movflags", "+faststart",
      outputPath
    ], { maxBuffer: 10 * 1024 * 1024 });

    return await readFile(outputPath);
  } catch (error) {
    const detail = String(error?.stderr || error?.message || error).slice(-3000);
    throw new Error(`No se pudo aplicar la identidad visual exacta al fallback: ${detail}`, { cause: error });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
