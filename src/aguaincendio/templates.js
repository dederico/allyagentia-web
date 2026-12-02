function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function shell(title, body, script = "") {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="/aguaincendio/app.css?v=20261202-3"><link rel="stylesheet" href="/aguaincendio/matchup.css?v=20261202-2"></head><body>${body}${script ? `<script src="${script}" defer></script>` : ""}</body></html>`;
}

const header = (label) => `<header><img src="/aguaincendio/logo.jpg" alt="AguaIncendio"><span>${label}</span></header>`;

export function campaignPage(campaign) {
  const count = campaign.candidates.length;
  const articles = campaign.candidates.map((candidate) => `<article><img src="${candidate.imagePath}" alt="${esc(candidate.name)}"><h2>${esc(candidate.name)}</h2></article>`);
  const cards = count === 2
    ? `${articles[0]}<strong aria-hidden="true">VS</strong>${articles[1]}`
    : `<strong aria-hidden="true">VS</strong>${articles.join("")}`;
  const visual = campaign.videoPath
    ? `<section class="video-matchup candidates-${count}"><video src="${campaign.videoPath}" controls playsinline muted loop preload="metadata" poster="/aguaincendio/logo.jpg"></video></section>`
    : `<section class="versus candidates-${count}">${cards}</section>`;
  const ballot = campaign.candidates.map((candidate) => `<button data-key="${candidate.key}">Votar por ${esc(candidate.name)}</button>`).join("");
  return shell(
    `${campaign.cityName} | AguaIncendio`,
    `${header("SONDEO DEMOSTRATIVO")}<main data-slug="${campaign.slug}"><p class="eyebrow">${esc(campaign.cityName)}</p><h1>¿Quién representa mejor a tu comunidad?</h1><p class="lede">Elige una opción. Guardamos únicamente conteos generales.</p>${visual}<section class="ballot candidates-${count}">${ballot}</section><p id="status" aria-live="polite"></p><section class="live-results" aria-live="polite"><div class="results-heading"><div><p class="eyebrow">Resultados en tiempo real</p><h2>Conteo general</h2></div><strong id="result-total">Cargando…</strong></div><div id="public-results"><p>Consultando resultados…</p></div><small>Los resultados son agregados y se actualizan automáticamente.</small></section><aside><b>Privacidad</b><br>Un voto por dispositivo y encuesta. No solicitamos nombre, teléfono, ubicación ni cuentas sociales.</aside></main><footer>AguaIncendio · Datos agregados · Sin perfiles individuales</footer>`,
    "/aguaincendio/survey.js?v=20261202-2"
  );
}

export function dashboardPage(campaign) {
  return shell(
    `Dashboard ${campaign.cityName}`,
    `${header("PANEL PRIVADO")}<main data-slug="${campaign.slug}" class="dashboard"><section id="login"><h1>Dashboard de ${esc(campaign.cityName)}</h1><form><input name="password" type="password" required autocomplete="current-password"><button>Entrar</button></form><p class="message"></p></section><section id="results" hidden><div class="top"><h1>${esc(campaign.cityName)}</h1><button id="sync">Sincronizar Drive</button></div><div class="metrics"><article><span>Votos</span><strong id="votes">0</strong></article><article><span>Visitas</span><strong id="visits">0</strong></article></div><div id="candidates"></div><h2>Origen de visitas</h2><div id="sources"></div></section></main>`,
    "/aguaincendio/dashboard.js"
  );
}
