const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");

toggle?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
});

nav?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) return;
  nav.classList.remove("open");
  toggle?.setAttribute("aria-expanded", "false");
});

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

const dateText = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(date);
};

async function campaigns() {
  const response = await fetch("/api/aguaincendio/campaigns", { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("No se pudieron cargar los careos.");
  const payload = await response.json();
  return Array.isArray(payload.campaigns) ? payload.campaigns : [];
}

async function results(slug) {
  const response = await fetch(`/api/aguaincendio/campaigns/${encodeURIComponent(slug)}/results`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("No se pudieron cargar los resultados.");
  return response.json();
}

function countdownMarkup(closesAt) {
  if (!closesAt) return "";
  return `<span data-countdown="${escapeHtml(closesAt)}">Cierra ${escapeHtml(dateText(closesAt))}</span>`;
}

function startCountdowns() {
  const update = () => {
    document.querySelectorAll("[data-countdown]").forEach((node) => {
      const end = Date.parse(node.dataset.countdown);
      if (!Number.isFinite(end)) return;
      const remaining = end - Date.now();
      if (remaining <= 0) { node.textContent = "Careo cerrado"; return; }
      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      node.textContent = `Cierra en ${days}d ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    });
  };
  update();
  if (document.querySelector("[data-countdown]")) setInterval(update, 1000);
}

async function renderFeatured() {
  const target = document.querySelector("#featured-careo");
  if (!target) return;
  try {
    const list = await campaigns();
    const campaign = list.find((item) => item.phase === "open") || list[0];
    if (!campaign) {
      target.innerHTML = `<p class="careo-kicker">Careo de la semana</p><h1>No fabricamos escenarios. Detectamos oportunidades reales.</h1><p class="section-intro">Pronto anunciamos el siguiente careo.</p>`;
      return;
    }
    const data = await results(campaign.slug);
    const people = Array.isArray(data.candidates) ? data.candidates : [];
    target.style.setProperty("--candidate-count", String(Math.min(Math.max(people.length, 1), 4)));
    target.innerHTML = `<div class="careo-head"><div><p class="careo-kicker">Careo de la semana</p><h1>${escapeHtml(campaign.title)}</h1></div><span class="careo-status">${campaign.phase === "closed" ? "Cerrado" : "Sondeo abierto"}</span></div>
      <div class="careo-candidates">${people.map((person) => `<article class="candidate-card"><img src="/api/aguaincendio/campaigns/${encodeURIComponent(campaign.slug)}/images/${encodeURIComponent(person.key)}" alt="Fotografía de ${escapeHtml(person.name)}"><div><strong>${escapeHtml(person.name)}</strong><span>${Number(person.percentage || 0).toLocaleString("es-MX")}% · ${Number(person.count || 0).toLocaleString("es-MX")} votos</span><div class="result-bar"><i style="width:${Math.max(0, Math.min(100, Number(person.percentage || 0)))}%"></i></div></div></article>`).join("")}</div>
      <div class="careo-footer"><p>${Number(data.totalVotes || 0).toLocaleString("es-MX")} votos registrados${campaign.closesAt ? ` · ${countdownMarkup(campaign.closesAt)}` : ""}</p><a class="button button-fire" href="/${encodeURIComponent(campaign.slug)}">Ver careo y votar</a></div>`;
    startCountdowns();
  } catch {
    target.innerHTML = `<p class="careo-kicker">Careo de la semana</p><h1>No fabricamos escenarios. Detectamos oportunidades reales.</h1><p class="section-intro">Consulta todos los sondeos activos.</p><a class="button button-fire" href="/careos">Ver careos</a>`;
  }
}

async function renderCareos() {
  const target = document.querySelector("#careos-list");
  if (!target) return;
  try {
    const list = await campaigns();
    if (!list.length) {
      target.innerHTML = `<div class="panel"><h2>Próximamente</h2><p class="muted">Todavía no hay careos publicados.</p></div>`;
      return;
    }
    const phaseLabel = { open: "Sondeo abierto", closed: "Cerrado" };
    target.innerHTML = list.map((campaign) => `<article class="careo-list-card"><div><p class="careo-kicker">${escapeHtml(phaseLabel[campaign.phase] || "Careo")}</p><h2>${escapeHtml(campaign.title)}</h2><p>${escapeHtml(campaign.cityName)}${campaign.closesAt ? ` · ${countdownMarkup(campaign.closesAt)}` : ""}</p></div><a class="button button-fire" href="/${encodeURIComponent(campaign.slug)}">${campaign.phase === "open" ? "Votar y ver resultados" : "Ver resultados"}</a></article>`).join("");
    startCountdowns();
  } catch {
    target.innerHTML = `<div class="panel"><h2>No pudimos cargar los careos</h2><p class="muted">Actualiza la página para intentar de nuevo.</p></div>`;
  }
}

renderFeatured();
renderCareos();
