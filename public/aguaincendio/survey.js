const main = document.querySelector("main[data-slug]");
const slug = main?.dataset.slug;
const status = document.querySelector("#status");
const results = document.querySelector("#public-results");
const resultTotal = document.querySelector("#result-total");
const video = document.querySelector(".video-matchup video");
const soundToggle = document.querySelector(".sound-toggle");
const liveResults = document.querySelector("#live-results");
const postVote = document.querySelector("#post-vote");
const countdownBox = document.querySelector(".campaign-countdown");
const countdown = document.querySelector("#campaign-countdown");
let resultsLoaded = false;

function source() {
  const value = new URLSearchParams(location.search).get("src")?.toLowerCase();
  return ["facebook", "instagram", "x", "tiktok", "whatsapp", "direct"].includes(value) ? value : (document.referrer ? "unknown" : "direct");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

async function loadResults() {
  try {
    const response = await fetch(`/api/aguaincendio/campaigns/${slug}/results`, { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    resultsLoaded = true;
    liveResults.hidden = false;
    postVote.hidden = false;
    resultTotal.textContent = `${data.totalVotes.toLocaleString("es-MX")} ${data.totalVotes === 1 ? "voto" : "votos"}`;
    results.innerHTML = data.candidates.map((candidate) => `<article class="row"><b>${escapeHtml(candidate.name)}</b><span class="bar"><i style="width:${candidate.percentage}%"></i></span><span>${candidate.count.toLocaleString("es-MX")} · ${candidate.percentage}%</span></article>`).join("");
    return true;
  } catch {
    if (resultsLoaded && !results.children.length) results.innerHTML = "<p>No pudimos actualizar los resultados en este momento.</p>";
    return false;
  }
}

async function loadOtherCampaigns() {
  const container = document.querySelector("#other-campaigns");
  if (!container) return;
  try {
    const response = await fetch("/api/aguaincendio/campaigns", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    const others = data.campaigns.filter((campaign) => campaign.slug !== slug);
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

function configureCountdown() {
  if (!countdownBox || !countdown) return;
  const closesAt = Date.parse(countdownBox.dataset.closesAt || "");
  if (!Number.isFinite(closesAt)) {
    countdownBox.hidden = true;
    return;
  }
  const update = () => {
    const remaining = Math.max(0, closesAt - Date.now());
    if (!remaining) {
      countdown.textContent = "Sondeo cerrado";
      countdownBox.classList.add("urgent", "closed");
      document.querySelectorAll("[data-key]").forEach((button) => { button.disabled = true; });
      return false;
    }
    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor(totalSeconds % 86400 / 3600);
    const minutes = Math.floor(totalSeconds % 3600 / 60);
    const seconds = totalSeconds % 60;
    const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
    countdown.textContent = `Cierra en ${days ? `${days} ${days === 1 ? "día" : "días"} ` : ""}${clock}`;
    countdownBox.classList.toggle("urgent", remaining <= 86400000);
    return true;
  };
  if (update()) {
    const timer = setInterval(() => { if (!update()) clearInterval(timer); }, 1000);
  }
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
  configureCountdown();
  loadOtherCampaigns();
  loadResults();
  setInterval(() => { if (!document.hidden && resultsLoaded) loadResults(); }, 3000);
  fetch(`/api/aguaincendio/campaigns/${slug}/traffic`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: source() }),
    keepalive: true
  }).catch(() => {});

  document.querySelectorAll("[data-key]").forEach((button) => button.addEventListener("click", async () => {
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
      if (!response.ok) throw new Error();
      status.textContent = "¡Gracias! Tu voto quedó registrado en el conteo general.";
      await loadResults();
    } catch {
      status.textContent = "No pudimos registrar el voto. Intenta nuevamente.";
      document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = false; });
    }
  }));
}
