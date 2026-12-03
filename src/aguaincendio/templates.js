function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function shell(title, body, script = "", metadata = null) {
  const social = metadata ? `<meta name="description" content="${esc(metadata.description)}"><link rel="canonical" href="${esc(metadata.canonicalUrl)}"><meta property="og:type" content="website"><meta property="og:locale" content="es_MX"><meta property="og:url" content="${esc(metadata.canonicalUrl)}"><meta property="og:title" content="${esc(metadata.ogTitle)}"><meta property="og:description" content="${esc(metadata.ogDescription)}">${metadata.ogImage ? `<meta property="og:image" content="${esc(metadata.ogImage)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ""}<meta name="twitter:card" content="${esc(metadata.twitterCard)}"><meta name="twitter:title" content="${esc(metadata.ogTitle)}"><meta name="twitter:description" content="${esc(metadata.ogDescription)}">${metadata.ogImage ? `<meta name="twitter:image" content="${esc(metadata.ogImage)}">` : ""}` : "";
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${social}<link rel="stylesheet" href="/aguaincendio/app.css?v=20261202-4"><link rel="stylesheet" href="/aguaincendio/matchup.css?v=20261202-3"></head><body>${body}${script ? `<script src="${script}" defer></script>` : ""}</body></html>`;
}

const header = (label) => `<header><img src="/aguaincendio/logo.jpg" alt="AguaIncendio"><span>${label}</span></header>`;

export function campaignPage(campaign) {
  const count = campaign.candidates.length;
  const copy = {
    headerLabel: campaign.content?.headerLabel ?? "SONDEO DEMOSTRATIVO",
    eyebrow: campaign.content?.eyebrow ?? campaign.cityName,
    h1: campaign.content?.h1 ?? "¿Quién representa mejor a tu comunidad?",
    h1Size: campaign.content?.h1Size ?? "medium",
    intro: campaign.content?.intro ?? "Elige una opción. Guardamos únicamente conteos generales.",
    resultsEyebrow: campaign.content?.resultsEyebrow ?? "Resultados en tiempo real",
    resultsTitle: campaign.content?.resultsTitle ?? "Conteo general",
    privacy: campaign.content?.privacy ?? "Un voto por dispositivo y encuesta. No solicitamos nombre, teléfono, ubicación ni cuentas sociales.",
    footer: campaign.content?.footer ?? "AguaIncendio · Datos agregados · Sin perfiles individuales"
  };
  const canonicalUrl = campaign.content?.canonicalUrl ?? `https://aguaincendio.mx/${campaign.slug}`;
  const metadata = {
    description: campaign.content?.metaDescription ?? copy.intro,
    canonicalUrl,
    ogTitle: campaign.content?.ogTitle ?? copy.h1,
    ogDescription: campaign.content?.ogDescription ?? copy.intro,
    ogImage: campaign.content?.ogImage ?? "",
    twitterCard: campaign.content?.twitterCard ?? "summary_large_image"
  };
  const articles = campaign.candidates.map((candidate) => `<article><img src="${candidate.imagePath}" alt="${esc(candidate.name)}"><h2>${esc(candidate.name)}</h2></article>`);
  const cards = count === 2
    ? `${articles[0]}<strong aria-hidden="true">VS</strong>${articles[1]}`
    : `<strong aria-hidden="true">VS</strong>${articles.join("")}`;
  const visual = campaign.videoPath
    ? `<section class="video-matchup candidates-${count}"><video src="${campaign.videoPath}" controls autoplay playsinline muted loop preload="auto" poster="/aguaincendio/logo.jpg"></video><button class="sound-toggle" type="button" aria-pressed="false">🔊 Activar sonido</button></section>`
    : `<section class="versus candidates-${count}">${cards}</section>`;
  const ballot = campaign.candidates.map((candidate) => `<button data-key="${candidate.key}">Votar por ${esc(candidate.name)}</button>`).join("");
  return shell(
    campaign.content?.seoTitle ?? `${campaign.cityName} | AguaIncendio`,
    `${header(esc(copy.headerLabel))}<main data-slug="${campaign.slug}" class="h1-${esc(copy.h1Size)}"><p class="eyebrow">${esc(copy.eyebrow)}</p><h1>${esc(copy.h1)}</h1><p class="lede">${esc(copy.intro)}</p>${visual}<section class="ballot candidates-${count}">${ballot}</section><p id="status" aria-live="polite"></p><section class="live-results" aria-live="polite"><div class="results-heading"><div><p class="eyebrow">${esc(copy.resultsEyebrow)}</p><h2>${esc(copy.resultsTitle)}</h2></div><strong id="result-total">Cargando…</strong></div><div id="public-results"><p>Consultando resultados…</p></div><small>Los resultados son agregados y se actualizan automáticamente.</small></section><aside><b>Privacidad</b><br>${esc(copy.privacy)}</aside></main><footer>${esc(copy.footer)}</footer>`,
    "/aguaincendio/survey.js?v=20261202-3",
    metadata
  );
}

export function dashboardPage(campaign) {
  return shell(
    `Dashboard ${campaign.cityName}`,
    `${header("PANEL PRIVADO")}<main data-slug="${campaign.slug}" class="dashboard"><section id="login"><h1>Dashboard de ${esc(campaign.cityName)}</h1><form><input name="password" type="password" required autocomplete="current-password"><button>Entrar</button></form><p class="message"></p></section><section id="results" hidden><div class="top"><h1>${esc(campaign.cityName)}</h1><button id="sync">Sincronizar Drive</button></div><div class="metrics"><article><span>Votos</span><strong id="votes">0</strong></article><article><span>Visitas</span><strong id="visits">0</strong></article></div><div id="candidates"></div><h2>Origen de visitas</h2><div id="sources"></div></section></main>`,
    "/aguaincendio/dashboard.js"
  );
}
