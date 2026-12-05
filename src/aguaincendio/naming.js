import path from "node:path";

const IMAGES = new Set(["image/jpeg", "image/png", "image/webp"]);
const LOGOS = new Set(["logo", "aguaincendio", "aguaincendio-logo"]);
export const RESERVED_CAMPAIGN_SLUGS = new Set([
  "admin", "aguaincendio", "analisis", "api", "assets", "aviso-de-privacidad", "blog",
  "careos", "contactanos", "contacto", "encuestas", "favicon-png", "health", "m", "ola",
  "robots-txt", "servicios", "sitemap-xml", "termometro-nl"
]);

export function slugify(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function campaignSlug(value) {
  const slug = slugify(value);
  return slug === "gobernatura" ? "gubernatura" : slug;
}
export function isLogo(file) { return LOGOS.has(slugify(path.parse(String(file.name)).name)); }
export function displayName(filename) {
  return path.parse(String(filename)).name.replace(/^\d+[\s_.-]+/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/(^|\s)(\p{L})/gu, (_all, space, letter) => `${space}${letter.toLocaleUpperCase("es-MX")}`);
}
function folderDisplayName(name) {
  return String(name).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/(^|\s)(\p{L})/gu, (_all, space, letter) => `${space}${letter.toLocaleUpperCase("es-MX")}`);
}
export function validateFolder(folder, files) {
  const slug = campaignSlug(folder.name);
  const images = files.filter((file) => IMAGES.has(file.mimeType) && !isLogo(file)).sort((a, b) => a.name.localeCompare(b.name, "es"));
  if (!slug) return { valid: false, reason: "El nombre no produce una URL válida." };
  if (RESERVED_CAMPAIGN_SLUGS.has(slug)) return { valid: false, reason: "El nombre está reservado por el sitio público." };
  if (images.length < 2 || images.length > 4) return { valid: false, reason: `Se esperaban entre 2 y 4 imágenes y se encontraron ${images.length}.` };
  const keys = images.map((file) => slugify(path.parse(file.name).name));
  if (keys.some((key) => !key) || new Set(keys).size !== keys.length) return { valid: false, reason: "Los archivos deben producir nombres distintos." };
  return { valid: true, campaign: { slug, cityName: folderDisplayName(folder.name), folderId: folder.id, logo: files.find(isLogo) || null,
    candidates: images.map((file, order) => ({ key: keys[order], name: displayName(file.name), fileId: file.id, sourceName: file.name, mimeType: file.mimeType, checksum: file.md5Checksum || file.modifiedTime || file.id, order })) } };
}
