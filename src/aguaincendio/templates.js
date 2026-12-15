import crypto from "node:crypto";
import { campaignPhase } from "./schedule.js";

const OG_RENDER_VERSION = "3";

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function shareDescription(campaign, closesAt) {
  const names = new Intl.ListFormat("es-MX", { style: "long", type: "disjunction" }).format(campaign.candidates.map((candidate) => candidate.name));
  const match = String(closesAt || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return `${names}. Vota y mira el resultado al instante.`;
  const [, year, month, day, hour, minute] = match;
  const weekday = new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12)));
  return `${names}. Vota antes del ${weekday} ${Number(day)} a las ${hour}:${minute}.`;
}

export function campaignOgVersion(campaign) {
  const h1 = campaign.content?.h1 ?? "¿Quién representa mejor a tu comunidad?";
  const closesAt = campaign.content?.closesAt ?? "";
  const description = campaign.content?.ogDescription ?? shareDescription(campaign, closesAt);
  return crypto.createHash("sha256").update(`${OG_RENDER_VERSION}:${campaign.assetFingerprint}:${h1}:${description}`).digest("hex").slice(0, 12);
}

function shell(title, body, script = "", metadata = null, moduleScript = false) {
  const social = metadata ? `<meta name="description" content="${esc(metadata.description)}"><link rel="canonical" href="${esc(metadata.canonicalUrl)}"><meta property="og:type" content="website"><meta property="og:locale" content="es_MX"><meta property="og:url" content="${esc(metadata.canonicalUrl)}"><meta property="og:title" content="${esc(metadata.ogTitle)}"><meta property="og:description" content="${esc(metadata.ogDescription)}">${metadata.ogImage ? `<meta property="og:image" content="${esc(metadata.ogImage)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ""}<meta name="twitter:card" content="${esc(metadata.twitterCard)}"><meta name="twitter:title" content="${esc(metadata.ogTitle)}"><meta name="twitter:description" content="${esc(metadata.ogDescription)}">${metadata.ogImage ? `<meta name="twitter:image" content="${esc(metadata.ogImage)}">` : ""}` : "";
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${social}<link rel="stylesheet" href="/aguaincendio/app.css?v=20261202-4"><link rel="stylesheet" href="/aguaincendio/matchup.css?v=20261215-4"><link rel="stylesheet" href="/aguaincendio/survey-enhancements.css?v=20261203-1"><link rel="stylesheet" href="/aguaincendio/integrity.css?v=20261207-2"></head><body>${body}${script ? `<script${moduleScript ? ' type="module"' : ""} src="${script}" defer></script>` : ""}</body></html>`;
}

const social = `<a href="https://www.facebook.com/AguaIncendioMX" rel="noopener" target="_blank">Facebook</a><a href="https://www.instagram.com/AguaIncendioMX" rel="noopener" target="_blank">Instagram</a><a href="https://www.tiktok.com/@AguaIncendioMX" rel="noopener" target="_blank">TikTok</a>`;
const header = (label) => `<header><a class="header-brand" href="/" aria-label="AguaIncendio, inicio"><img src="/aguaincendio/logo.jpg" alt="AguaIncendio"></a><nav aria-label="Navegación de Aguaincendio"><a href="/">Inicio</a><a href="/cont%C3%A1ctanos">Contáctanos</a></nav><span>${label}</span></header>`;

export function campaignPage(campaign) {
  const count = campaign.candidates.length;
  const copy = {
    headerLabel: campaign.content?.headerLabel ?? "SONDEO ABIERTO",
    eyebrow: campaign.content?.eyebrow ?? campaign.cityName,
    h1: campaign.content?.h1 ?? "¿Quién representa mejor a tu comunidad?",
    h1Size: campaign.content?.h1Size ?? "medium",
    intro: campaign.content?.intro ?? "Elige una opción. Guardamos únicamente conteos generales.",
    resultsEyebrow: campaign.content?.resultsEyebrow ?? "Resultados en tiempo real",
    resultsTitle: campaign.content?.resultsTitle ?? "Conteo general",
    opensAt: campaign.content?.opensAt ?? "",
    closesAt: campaign.content?.closesAt ?? "",
    privacy: campaign.content?.privacy ?? "Un voto por dispositivo y encuesta. No solicitamos nombre, teléfono, ubicación ni cuentas sociales.",
    footer: campaign.content?.footer ?? "AguaIncendio · Datos agregados · Sin perfiles individuales"
  };
  const canonicalUrl = campaign.content?.canonicalUrl ?? `https://aguaincendio.mx/${campaign.slug}`;
  const socialDescription = campaign.content?.ogDescription ?? shareDescription(campaign, copy.closesAt);
  const phase = campaignPhase(copy);
  const ogVersion = campaignOgVersion(campaign);
  const metadata = {
    description: campaign.content?.metaDescription ?? copy.intro,
    canonicalUrl,
    ogTitle: campaign.content?.ogTitle ?? copy.h1,
    ogDescription: socialDescription,
    ogImage: `https://aguaincendio.mx/api/aguaincendio/campaigns/${campaign.slug}/og.jpg?v=${ogVersion}`,
    twitterCard: campaign.content?.twitterCard ?? "summary_large_image"
  };
  const articles = campaign.candidates.map((candidate) => `<article><img src="${candidate.imagePath}" alt="Fotografía de ${esc(candidate.name)}"><h2>${esc(candidate.name)}</h2></article>`);
  const cards = count === 2
    ? `${articles[0]}<strong aria-hidden="true">VS</strong>${articles[1]}`
    : `<strong aria-hidden="true">VS</strong>${articles.join("")}`;
  const visual = campaign.videoPath
    ? `<section class="video-matchup candidates-${count}"><video src="${campaign.videoPath}" controls autoplay playsinline muted loop preload="auto" poster="/aguaincendio/logo.jpg"></video><button class="sound-toggle" type="button" aria-pressed="false">🔊 Activar sonido</button></section>`
    : `<section class="versus candidates-${count}">${cards}</section>`;
  const disabled = phase === "open" ? "" : " disabled";
  const ballot = campaign.candidates.map((candidate) => `<button data-key="${candidate.key}"${disabled}><img src="${candidate.imagePath}" alt="Fotografía de ${esc(candidate.name)}"><span>Votar por ${esc(candidate.name)}</span></button>`).join("");
  const initialCountdown = phase === "scheduled" ? "Calculando apertura…" : phase === "closed" ? "Sondeo cerrado" : "Calculando cierre…";
  const countdown = copy.opensAt || copy.closesAt
    ? `<section class="campaign-countdown" data-opens-at="${esc(copy.opensAt)}" data-closes-at="${esc(copy.closesAt)}" data-phase="${phase}"><span>${phase === "scheduled" ? "Apertura" : "Cuenta regresiva"}</span><strong id="campaign-countdown">${initialCountdown}</strong></section>`
    : "";
  return shell(
    campaign.content?.seoTitle ?? `${campaign.cityName} | AguaIncendio`,
    `${header(esc(copy.headerLabel))}<main data-slug="${campaign.slug}" data-share-title="${esc(copy.h1)}" data-share-version="${ogVersion}" data-phase="${phase}" class="h1-${esc(copy.h1Size)}"><p class="eyebrow">${esc(copy.eyebrow)}</p><h1>${esc(copy.h1)}</h1><p class="lede">${esc(copy.intro)}</p>${countdown}${visual}<section class="ballot candidates-${count}">${ballot}</section><p id="status" aria-live="polite"></p><section class="live-results" id="live-results" aria-live="polite" hidden><div class="results-heading"><div><p class="eyebrow">${esc(copy.resultsEyebrow)}</p><h2>${esc(copy.resultsTitle)}</h2></div></div><div id="public-results"></div><small>Los resultados son agregados y se actualizan automáticamente.</small></section><section class="post-vote" id="post-vote" hidden><a class="share-whatsapp" id="share-whatsapp" href="#" target="_blank" rel="noopener">Compártelo por WhatsApp</a><div class="survey-links"><a href="#otros-careos">Ver otros careos</a><a href="/">Ir a Aguaincendio</a></div><section class="other-polls" id="otros-careos"><p class="eyebrow">Más sondeos</p><h2>Ver otros careos</h2><div id="other-campaigns"><p>Buscando encuestas activas…</p></div></section><article class="quote-card"><div><p class="eyebrow">Encuestas cara a cara</p><h2>¿Quieres saber qué piensan de verdad tus electores?</h2><p>Cotiza una encuesta cara a cara con AguaIncendio.</p></div><a href="/cont%C3%A1ctanos">Cotiza tu encuesta</a></article></section><aside><b>Privacidad</b><br>${esc(copy.privacy)}</aside></main><footer><span>${esc(copy.footer)}</span><nav aria-label="Redes sociales">${social}</nav></footer>`,
    "/aguaincendio/survey.js?v=20261215-1",
    metadata,
    true
  );
}

export function agendaDashboardPage() {
  return shell(
    "Agenda de careos | AguaIncendio",
    `${header("AGENDA PRIVADA")}<main class="agenda-dashboard"><section id="agenda-login"><p class="eyebrow">Administración</p><h1>Agenda de careos</h1><form><input name="password" type="password" required autocomplete="current-password" placeholder="Contraseña"><button>Entrar</button></form><p class="message" aria-live="polite"></p></section><section id="agenda" hidden><div class="top"><div><p class="eyebrow">Programación automática</p><h1>Agenda de careos</h1></div><button id="agenda-refresh" type="button">Actualizar</button></div><p class="agenda-note">Las fechas se capturan en horario de Monterrey. Las páginas cambian automáticamente entre programada, abierta y cerrada.</p><div id="agenda-list"></div><p id="agenda-message" class="message" aria-live="polite"></p></section></main>`,
    "/aguaincendio/agenda.js?v=20261203-1"
  );
}

export function dashboardPage(campaign) {
  return shell(
    `Dashboard ${campaign.cityName}`,
    `${header("PANEL PRIVADO")}<main data-slug="${campaign.slug}" class="dashboard"><section id="login"><h1>Dashboard de ${esc(campaign.cityName)}</h1><form><input name="password" type="password" required autocomplete="current-password"><button>Entrar</button></form><p class="message"></p></section><section id="results" hidden><div class="top"><h1>${esc(campaign.cityName)}</h1><button id="sync">Sincronizar Drive</button></div><div class="metrics"><article><span>Votos publicados</span><strong id="votes">0</strong></article><article><span>Visitas</span><strong id="visits">0</strong></article></div><section id="security-monitor" hidden><div class="private-heading"><div><p class="eyebrow">Sólo para administración</p><h2>Monitor privado de ataques</h2></div><span class="private-badge">PRIVADO</span></div><p class="integrity-note">Intentos de las últimas 24 horas. Las firmas son anónimas: no se guardan IP, nombre, correo ni la cadena completa del navegador.</p><div class="integrity-metrics security-metrics"><article><span>Intentos</span><strong id="security-attempts">0</strong></article><article><span>Bloqueados</span><strong id="security-blocked">0</strong></article><article><span>Aceptados</span><strong id="security-accepted">0</strong></article><article><span>Firmas activas</span><strong id="security-signatures">0</strong></article></div><p id="security-last-seen" class="integrity-note"></p><div class="security-grid"><div><h3>Objetivo de los intentos</h3><div id="security-targets"></div></div><div><h3>Motivos de bloqueo</h3><div id="security-outcomes"></div></div></div><h3>Firmas con mayor actividad</h3><div id="security-top-signatures"></div></section><section id="integrity" hidden><h2>Integridad del conteo</h2><p class="integrity-note">Clasificación técnica: un recibo representa una cookie única, no una persona identificada. Los ajustes preservan el conteo bruto y dejan historial.</p><div class="integrity-metrics"><article><span>Conteo bruto</span><strong id="raw-votes">0</strong></article><article><span>Ajustes auditados</span><strong id="adjustment-votes">0</strong></article><article><span>Con recibo de cookie</span><strong id="receipt-votes">0</strong></article><article><span>Con boleta reforzada</span><strong id="protected-votes">0</strong></article><article><span>Históricos sin recibo</span><strong id="legacy-votes">0</strong></article></div><div id="integrity-candidates"></div></section><h2>Resultado publicado</h2><div id="candidates"></div><h2>Origen de visitas</h2><div id="sources"></div></section></main>`,
    "/aguaincendio/dashboard.js?v=20261215-2"
  );
}
