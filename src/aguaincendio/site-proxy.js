import { slugify } from "./naming.js";

const LOCAL_PREFIXES = [
  "/aguaincendio",
  "/api/aguaincendio"
];

const LOCAL_PATHS = new Set([
  "/health",
  "/agenda_dashboard"
]);

function normalizedOrigin(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : "";
  } catch {
    return "";
  }
}

function localPrefix(pathname) {
  return LOCAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function campaignSlug(pathname) {
  const dashboard = pathname.match(/^\/([^/]+)\/dashboard\/?$/);
  if (dashboard) return dashboard[1];
  const single = pathname.match(/^\/([^/]+)\/?$/);
  if (!single) return "";
  return single[1].endsWith("_dashboard") ? single[1].slice(0, -10) : single[1];
}

async function belongsToLocalApp(request, store) {
  const pathname = request.path;
  if (LOCAL_PATHS.has(pathname) || localPrefix(pathname) || pathname.startsWith("/gobernatura")) return true;
  const slug = campaignSlug(pathname);
  if (!slug) return false;
  const normalized = slugify(slug);
  return Boolean(await store.getCampaign(normalized)) || await store.isCampaignDeleted(normalized);
}

function forwardedHeaders(request, sourceOrigin, publicOrigin) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    const lower = name.toLowerCase();
    if (value == null || ["host", "connection", "content-length", "accept-encoding"].includes(lower)) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  if (headers.has("origin")) headers.set("origin", sourceOrigin);
  if (headers.has("referer")) headers.set("referer", headers.get("referer").replace(publicOrigin, sourceOrigin));
  headers.set("x-forwarded-host", request.get("host") || "aguaincendio.mx");
  headers.set("x-forwarded-proto", request.protocol || "https");
  return headers;
}

function copyResponseHeaders(upstream, response, sourceOrigin, publicOrigin) {
  for (const [name, value] of upstream.headers) {
    const lower = name.toLowerCase();
    if (["content-length", "content-encoding", "transfer-encoding", "connection", "set-cookie"].includes(lower)) continue;
    response.setHeader(name, lower === "location" ? value.replace(sourceOrigin, publicOrigin) : value);
  }
  const cookies = upstream.headers.getSetCookie?.() || [];
  for (const cookie of cookies) {
    const rewritten = cookie.replace(/;\s*Domain=[^;]+/i, "");
    response.appendHeader("set-cookie", rewritten);
  }
}

function rewriteHtml(html, sourceOrigin, publicOrigin) {
  return html.split(sourceOrigin).join(publicOrigin);
}

function unavailable(request, response) {
  response.set("Cache-Control", "no-store");
  response.set("Retry-After", "60");
  if (!request.accepts("html")) return response.status(503).type("text").send("Servicio temporalmente no disponible.");
  return response.status(503).type("html").send(`<!doctype html>
<html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>AguaIncendio · Servicio temporalmente no disponible</title>
<style>html{color-scheme:dark}body{margin:0;background:#111214;color:#f4efe6;font:18px/1.6 system-ui,sans-serif;display:grid;min-height:100vh;place-items:center}main{max-width:42rem;padding:3rem;text-align:center}img{width:110px;height:auto}h1{font-size:clamp(2rem,7vw,4rem);line-height:1.05}p{color:#c5c1b9}a{display:inline-block;margin-top:1rem;padding:.8rem 1.2rem;border-radius:.5rem;background:#e4492e;color:white;text-decoration:none;font-weight:700}</style></head>
<body><main><img src="/aguaincendio/logo.jpg" alt="AguaIncendio"><h1>Volvemos en un momento</h1><p>El sitio público está temporalmente fuera de servicio. Las campañas, votos y resultados existentes permanecen protegidos.</p><a href="/">Reintentar</a></main></body></html>`);
}

export function createSiteProxy({ origin, publicOrigin, store, fetchImpl = fetch }) {
  const sourceOrigin = normalizedOrigin(origin);
  const canonicalOrigin = normalizedOrigin(publicOrigin) || "https://aguaincendio.mx";
  if (!sourceOrigin) return null;

  return async function siteProxy(request, response, next) {
    try {
      if (await belongsToLocalApp(request, store)) return next();
      const target = new URL(request.originalUrl || request.url, sourceOrigin);
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const upstream = await fetchImpl(target, {
        method: request.method,
        headers: forwardedHeaders(request, sourceOrigin, canonicalOrigin),
        body: hasBody ? request : undefined,
        duplex: hasBody ? "half" : undefined,
        redirect: "manual",
        signal: AbortSignal.timeout(15_000)
      });

      if (upstream.status >= 500) {
        console.error("AguaIncendio frontend respondió", upstream.status, target.pathname);
        return unavailable(request, response);
      }

      copyResponseHeaders(upstream, response, sourceOrigin, canonicalOrigin);
      response.status(upstream.status);
      const contentType = upstream.headers.get("content-type") || "";
      if (contentType.includes("text/html")) {
        const html = rewriteHtml(await upstream.text(), sourceOrigin, canonicalOrigin);
        return response.type("html").send(html);
      }
      return response.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (error) {
      console.error("AguaIncendio frontend no disponible", error.message);
      return unavailable(request, response);
    }
  };
}
