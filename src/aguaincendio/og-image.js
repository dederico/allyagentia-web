import sharp from "sharp";

const WIDTH = 1200;
const HEIGHT = 630;
const TOP_ALIGNED_PORTRAITS = new Set([
  "itzel-castillo",
  "jose-luis-garza",
  "mario-salinas"
]);

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
}

function lines(value, max = 42, limit = 2) {
  const words = String(value).trim().split(/\s+/);
  const result = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= max || !current) current = next;
    else { result.push(current); current = word; }
  }
  if (current) result.push(current);
  if (result.length > limit) {
    result.splice(limit);
    result[limit - 1] = `${result[limit - 1].replace(/[.…]+$/, "")}…`;
  }
  return result;
}

function placeholder(width, height) {
  return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#171d29"/><circle cx="50%" cy="42%" r="55" fill="#343d50"/><path d="M50 ${height - 30} Q${width / 2} ${height / 2} ${width - 50} ${height - 30}" fill="#343d50"/></svg>`);
}

async function fitted(bytes, width, height, fit = "cover", position = "attention") {
  try {
    return await sharp(bytes).rotate().resize(width, height, { fit, position, background: { r: 9, g: 11, b: 16, alpha: 0 } }).png().toBuffer();
  } catch {
    return sharp(placeholder(width, height)).png().toBuffer();
  }
}

async function rounded(bytes, width, height, position = "attention") {
  const image = await fitted(bytes, width, height, "cover", position);
  const mask = Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="${height}" rx="16" fill="#fff"/></svg>`);
  return sharp(image).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}

export async function renderCampaignOg({ campaign, references }) {
  const candidates = campaign.candidates.slice(0, 4);
  const count = candidates.length;
  const layout = count === 2
    ? { width: 360, height: 310, gap: 42 }
    : count === 3
      ? { width: 286, height: 310, gap: 28 }
      : { width: 246, height: 300, gap: 22 };
  const totalWidth = count * layout.width + (count - 1) * layout.gap;
  const startX = Math.round((WIDTH - totalWidth) / 2);
  const photoY = 238;
  const question = campaign.content?.h1 ?? "¿Quién representa mejor a tu comunidad?";
  const questionLines = lines(question);
  const imageLayers = await Promise.all(candidates.map(async (candidate, index) => ({
    input: await rounded(
      references[index]?.bytes,
      layout.width - 8,
      layout.height - 8,
      TOP_ALIGNED_PORTRAITS.has(candidate.key) ? "north" : "attention"
    ),
    left: startX + index * (layout.width + layout.gap) + 4,
    top: photoY + 4
  })));
  const logo = await fitted(references[candidates.length]?.bytes, 104, 104, "contain");
  const frames = candidates.map((_candidate, index) => {
    const x = startX + index * (layout.width + layout.gap);
    return `<rect x="${x}" y="${photoY}" width="${layout.width}" height="${layout.height}" rx="20" fill="#111722" stroke="#edbb62" stroke-width="4"/>`;
  }).join("");
  const names = candidates.map((candidate, index) => {
    const center = startX + index * (layout.width + layout.gap) + layout.width / 2;
    return `<text x="${center}" y="${photoY + layout.height + 38}" text-anchor="middle" class="name">${escapeXml(candidate.name)}</text>`;
  }).join("");
  const questionText = questionLines.map((line, index) => `<text x="174" y="${125 + index * 49}" class="question">${escapeXml(line)}</text>`).join("");
  const overlay = Buffer.from(`<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="glowA"><stop stop-color="#255b7d" stop-opacity=".7"/><stop offset="1" stop-color="#08090d" stop-opacity="0"/></radialGradient>
      <radialGradient id="glowB"><stop stop-color="#9d2d24" stop-opacity=".65"/><stop offset="1" stop-color="#08090d" stop-opacity="0"/></radialGradient>
      <style>.question{fill:#fff;font:800 40px Arial,Helvetica,sans-serif}.name{fill:#fff;font:700 ${count === 4 ? 21 : 24}px Arial,Helvetica,sans-serif}.brand{fill:#edbb62;font:800 20px Arial,Helvetica,sans-serif;letter-spacing:3px}.label{fill:#abb3c2;font:700 16px Arial,Helvetica,sans-serif;letter-spacing:3px}</style>
    </defs>
    <rect width="1200" height="630" fill="#08090d"/><circle cx="250" cy="360" r="430" fill="url(#glowA)"/><circle cx="1000" cy="310" r="430" fill="url(#glowB)"/>
    <text x="174" y="52" class="brand">AGUAINCENDIO</text><text x="174" y="76" class="label">SONDEO ABIERTO EN LÍNEA</text>
    ${questionText}${frames}${names}
  </svg>`);
  return sharp(overlay)
    .composite([{ input: logo, left: 42, top: 34 }, ...imageLayers])
    .jpeg({ quality: 90, chromaSubsampling: "4:4:4" })
    .toBuffer();
}
