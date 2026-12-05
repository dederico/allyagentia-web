const main = typeof document === "undefined" ? null : document.querySelector("main[data-slug]");
const slug = main?.dataset.slug;
const status = typeof document === "undefined" ? null : document.querySelector("#status");
const results = typeof document === "undefined" ? null : document.querySelector("#public-results");
const resultTotal = typeof document === "undefined" ? null : document.querySelector("#result-total");
const video = typeof document === "undefined" ? null : document.querySelector(".video-matchup video");
const soundToggle = typeof document === "undefined" ? null : document.querySelector(".sound-toggle");
const liveResults = typeof document === "undefined" ? null : document.querySelector("#live-results");
const postVote = typeof document === "undefined" ? null : document.querySelector("#post-vote");
const countdownBox = typeof document === "undefined" ? null : document.querySelector(".campaign-countdown");
const countdown = typeof document === "undefined" ? null : document.querySelector("#campaign-countdown");
let resultsLoaded = false;
let resultsLoading = false;
let voteLocked = false;

function source() {
  const value = new URLSearchParams(location.search).get("src")?.toLowerCase();
  return ["facebook", "instagram", "x", "tiktok", "whatsapp", "direct"].includes(value) ? value : (document.referrer ? "unknown" : "direct");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

export function renderPublicResults(data, { hideVoteCounts = false } = {}) {
  const rowsHtml = data.candidates.map((candidate) => {
    const percentage = Number(candidate.percentage);
    const detail = hideVoteCounts
      ? `${percentage}%`
      : `<span class="vote-count">${Number(candidate.count).toLocaleString("es-MX")}</span> · ${percentage}%`;
    return `<article class="row"><b>${escapeHtml(candidate.name)}</b><span class="bar"><i style="width:${percentage}%"></i></span><span>${detail}</span></article>`;
  }).join("");
  return {
    hideTotal: hideVoteCounts,
    totalText: hideVoteCounts ? "" : `${Number(data.totalVotes).toLocaleString("es-MX")} ${Number(data.totalVotes) === 1 ? "voto" : "votos"}`,
    percentages: data.candidates.map((candidate) => Number(candidate.percentage)),
    rowsHtml
  };
}

async function loadResults() {
  if (resultsLoading) return false;
  resultsLoading = true;
  try {
    const response = await fetch(`/api/aguaincendio/campaigns/${slug}/results`, { cache: "no-store" });
    if (response.status === 403) {
      resultsLoaded = false;
      liveResults.hidden = true;
      postVote.hidden = true;
      return false;
    }
    if (!response.ok) throw new Error();
    const data = await response.json();
    resultsLoaded = true;
    liveResults.hidden = false;
    postVote.hidden = false;
    const view = renderPublicResults(data, { hideVoteCounts: main?.dataset.hideVoteCounts === "true" });
    resultTotal.hidden = view.hideTotal;
    resultTotal.textContent = view.totalText;
    results.innerHTML = view.rowsHtml;
    return true;
  } catch {
    if (resultsLoaded && !results.children.length) results.innerHTML = "<p>No pudimos actualizar los resultados en este momento.</p>";
    return false;
  } finally {
    resultsLoading = false;
  }
}

async function loadOtherCampaigns() {
  const container = document.querySelector("#other-campaigns");
  if (!container) return;
  try {
    const response = await fetch("/api/aguaincendio/campaigns", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    const others = data.campaigns.filter((campaign) => campaign.slug !== slug && campaign.phase === "open");
    container.innerHTML = others.length
      ? others.map((campaign) => `<a href="/${encodeURIComponent(campaign.slug)}"><b>${escapeHtml(campaign.cityName)}</b><span>${escapeHtml(campaign.title)}</span></a>`).join("")
      : "<p>Pronto habrá más careos disponibles.</p>";
  } catch { container.innerHTML = "<p>No pudimos consultar otros careos.</p>"; }
}

function configureShare() {
  const link = document.querySelector("#share-whatsapp");
  if (!link) return;
  const query = new URLSearchParams({ src: "whatsapp" });
  if (main?.dataset.shareVersion) query.set("v", main.dataset.shareVersion);
  const cleanUrl = `${location.origin}/${encodeURIComponent(slug)}?${query}`;
  link.href = `https://wa.me/?text=${encodeURIComponent(`Vota aquí: ${cleanUrl}`)}`;
}

function configureSchedule() {
  const opensAt = Date.parse(countdownBox?.dataset.opensAt || "");
  const closesAt = Date.parse(countdownBox?.dataset.closesAt || "");
  const label = countdownBox?.querySelector("span");
  const buttons = [...document.querySelectorAll("[data-key]")];
  const phase = () => {
    const now = Date.now();
    if (Number.isFinite(opensAt) && now < opensAt) return "scheduled";
    if (Number.isFinite(closesAt) && now >= closesAt) return "closed";
    return "open";
  };
  const duration = (remaining) => {
    const totalSeconds = Math.max(0, Math.floor(remaining / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor(totalSeconds % 86400 / 3600);
    const minutes = Math.floor(totalSeconds % 3600 / 60);
    const seconds = totalSeconds % 60;
    const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
    return `${days ? `${days} ${days === 1 ? "día" : "días"} ` : ""}${clock}`;
  };
  let previousPhase = null;
  const update = () => {
    const current = phase();
    main.dataset.phase = current;
    buttons.forEach((button) => { button.disabled = current !== "open" || voteLocked; });
    if (current === "scheduled") {
      liveResults.hidden = true;
      postVote.hidden = true;
      if (countdownBox && countdown) {
        countdownBox.hidden = false;
        countdownBox.classList.remove("urgent", "closed");
        label.textContent = "Apertura";
        countdown.textContent = `Abre en ${duration(opensAt - Date.now())}`;
      }
    } else if (current === "closed") {
      if (countdownBox && countdown) {
        countdownBox.hidden = false;
        countdownBox.classList.add("urgent", "closed");
        label.textContent = "Estado";
        countdown.textContent = "Sondeo cerrado";
      }
      if (!resultsLoaded) loadResults();
    } else {
      if (countdownBox && countdown && Number.isFinite(closesAt)) {
        const remaining = closesAt - Date.now();
        countdownBox.hidden = false;
        countdownBox.classList.remove("closed");
        countdownBox.classList.toggle("urgent", remaining <= 86400000);
        label.textContent = "Cuenta regresiva";
        countdown.textContent = `Cierra en ${duration(remaining)}`;
      } else if (countdownBox) {
        countdownBox.hidden = true;
      }
      if (!resultsLoaded) loadResults();
    }
    if (current !== previousPhase) {
      previousPhase = current;
      if (current === "open") status.textContent = "";
      if (current === "closed") status.textContent = "Este sondeo ya cerró.";
    }
  };
  update();
  setInterval(update, 1000);
}

if (slug) {
  if (video && soundToggle) {
    video.muted = true;
    video.play().catch(() => { soundToggle.textContent = "▶ Reproducir con sonido"; });
    soundToggle.addEventListener("click", async () => {
      const enableSound = video.muted;
      video.muted = !enableSound;
      if (enableSound) video.volume = 1;
      try { await video.play(); } catch { video.muted = true; }
      const soundEnabled = !video.muted;
      soundToggle.setAttribute("aria-pressed", String(soundEnabled));
      soundToggle.textContent = soundEnabled ? "🔇 Silenciar" : "🔊 Activar sonido";
    });
    video.addEventListener("volumechange", () => {
      const soundEnabled = !video.muted && video.volume > 0;
      soundToggle.setAttribute("aria-pressed", String(soundEnabled));
      soundToggle.textContent = soundEnabled ? "🔇 Silenciar" : "🔊 Activar sonido";
    });
  }
  configureShare();
  configureSchedule();
  loadOtherCampaigns();
  setInterval(() => { if (!document.hidden && resultsLoaded) loadResults(); }, 3000);
  fetch(`/api/aguaincendio/campaigns/${slug}/traffic`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: source() }),
    keepalive: true
  }).catch(() => {});

  document.querySelectorAll("[data-key]").forEach((button) => button.addEventListener("click", async () => {
    voteLocked = true;
    document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = true; });
    status.textContent = "Registrando tu voto…";
    try {
      const response = await fetch(`/api/aguaincendio/campaigns/${slug}/votes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateKey: button.dataset.key })
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 409) {
        status.textContent = data.error || "Este dispositivo ya registró un voto en esta encuesta.";
        await loadResults();
        return;
      }
      if (response.status === 410) {
        status.textContent = data.error || "Este sondeo ya cerró.";
        return;
      }
      if (response.status === 403 && data.code === "poll_not_open") {
        status.textContent = data.error || "Este sondeo todavía no abre.";
        return;
      }
      if (!response.ok) throw new Error();
      status.textContent = "¡Gracias! Tu voto quedó registrado en el conteo general.";
      await loadResults();
    } catch {
      status.textContent = "No pudimos registrar el voto. Intenta nuevamente.";
      voteLocked = false;
      if (main.dataset.phase === "open") document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = false; });
    }
  }));
}
