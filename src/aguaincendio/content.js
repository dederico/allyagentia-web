const LIMITS = {
  headerLabel: 80,
  eyebrow: 100,
  h1: 180,
  h1Size: 10,
  intro: 300,
  seoTitle: 220,
  metaDescription: 320,
  canonicalUrl: 500,
  ogTitle: 220,
  ogDescription: 400,
  ogImage: 500,
  twitterCard: 40,
  resultsEyebrow: 100,
  resultsTitle: 140,
  closesAt: 64,
  privacy: 400,
  footer: 180
};

export function validateContentPatch(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, error: "Se requiere un objeto JSON." };
  }
  const entries = Object.entries(input);
  if (!entries.length) return { valid: false, error: "Incluye al menos un campo para actualizar." };
  const content = {};
  for (const [key, value] of entries) {
    const limit = LIMITS[key];
    if (!limit) return { valid: false, error: `Campo no permitido: ${key}.` };
    if (value === null) { content[key] = null; continue; }
    if (typeof value !== "string") return { valid: false, error: `${key} debe ser texto o null.` };
    const clean = value.trim();
    if (key === "h1Size" && !["small", "medium", "large"].includes(clean)) {
      return { valid: false, error: "h1Size debe ser small, medium o large." };
    }
    if (key === "twitterCard" && !["summary", "summary_large_image"].includes(clean)) {
      return { valid: false, error: "twitterCard debe ser summary o summary_large_image." };
    }
    if (key === "closesAt" && (!Number.isFinite(Date.parse(clean)) || !/[zZ]|[+-]\d{2}:\d{2}$/.test(clean))) {
      return { valid: false, error: "closesAt debe ser una fecha ISO 8601 con zona horaria." };
    }
    if (["canonicalUrl", "ogImage"].includes(key)) {
      try { if (new URL(clean).protocol !== "https:") throw new Error(); }
      catch { return { valid: false, error: `${key} debe ser una URL HTTPS válida.` }; }
    }
    if (!clean || clean.length > limit) return { valid: false, error: `${key} debe contener entre 1 y ${limit} caracteres.` };
    content[key] = clean;
  }
  return { valid: true, content };
}
