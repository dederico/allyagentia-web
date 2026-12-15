const main = typeof document === "undefined" ? null : document.querySelector("main[data-slug]");
const slug = main?.dataset.slug;
const status = typeof document === "undefined" ? null : document.querySelector("#status");
const results = typeof document === "undefined" ? null : document.querySelector("#public-results");
const video = typeof document === "undefined" ? null : document.querySelector(".video-matchup video");
const soundToggle = typeof document === "undefined" ? null : document.querySelector(".sound-toggle");
const liveResults = typeof document === "undefined" ? null : document.querySelector("#live-results");
const postVote = typeof document === "undefined" ? null : document.querySelector("#post-vote");
const countdownBox = typeof document === "undefined" ? null : document.querySelector(".campaign-countdown");
const countdown = typeof document === "undefined" ? null : document.querySelector("#campaign-countdown");
let resultsLoaded = false;
let resultsLoading = false;
let voteLocked = false;
let ballotLoading = null;

const sourceAliases = new Map([
  ["facebook", "facebook"], ["fb", "facebook"], ["meta", "facebook"],
  ["instagram", "instagram"], ["ig", "instagram"],
  ["tiktok", "tiktok"], ["tik-tok", "tiktok"],
  ["whatsapp", "whatsapp"], ["wa", "whatsapp"],
  ["x", "x"], ["twitter", "x"],
  ["direct", "direct"]
]);

function sourceFromReferrer(referrer) {
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com" || host.endsWith(".fb.com")) return "facebook";
    if (host === "instagram.com" || host.endsWith(".instagram.com")) return "instagram";
    if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "tiktok";
    if (host === "whatsapp.com" || host.endsWith(".whatsapp.com") || host === "wa.me") return "whatsapp";
    if (host === "x.com" || host.endsWith(".x.com") || host === "twitter.com" || host.endsWith(".twitter.com") || host === "t.co") return "x";
  } catch {}
  return "unknown";
}

export function detectTrafficSource({ search = "", referrer = "" } = {}) {
  const params = new URLSearchParams(search);
  const tagged = params.get("src") ?? params.get("utm_source");
  if (tagged !== null) return sourceAliases.get(String(tagged).trim().toLowerCase()) || "unknown";
  return sourceFromReferrer(referrer);
}

function source() {
  return detectTrafficSource({ search: location.search, referrer: document.referrer });
}

async function requestBallot() {
  const response = await fetch(`/api/aguaincendio/campaigns/${slug}/ballots`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: source() })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ballotToken) {
    const error = new Error(data.error || "No pudimos preparar una boleta segura.");
    error.code = data.code;
    error.status = response.status;
    throw error;
  }
  return data.ballotToken;
}

function refreshBallot() {
  ballotLoading = requestBallot();
  return ballotLoading;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

export function renderPublicResults(data) {
  const rowsHtml = data.candidates.map((candidate) => {
    const percentage = Number(candidate.percentage);
    return `<article class="row"><b>${escapeHtml(candidate.name)}</b><span class="bar"><i style="width:${percentage}%"></i></span><span>${percentage}%</span></article>`;
  }).join("");
  return {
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
    results.innerHTML = renderPublicResults(data).rowsHtml;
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
  refreshBallot().catch(() => {});

  document.querySelectorAll("[data-key]").forEach((button) => button.addEventListener("click", async () => {
    voteLocked = true;
    document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = true; });
    status.textContent = "Registrando tu voto…";
    try {
      let ballotToken = await (ballotLoading || refreshBallot());
      const submit = async () => {
        const response = await fetch(`/api/aguaincendio/campaigns/${slug}/votes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ candidateKey: button.dataset.key, ballotToken })
        });
        return { response, data: await response.json().catch(() => ({})) };
      };
      let { response, data } = await submit();
      if (response.status === 409 && data.code === "invalid_ballot") {
        ballotToken = await refreshBallot();
        ({ response, data } = await submit());
      }
      if (response.status === 409) {
        status.textContent = data.error || "Este dispositivo ya registró un voto en esta encuesta.";
        if (data.code === "already_voted") await loadResults();
        else {
          voteLocked = false;
          document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = main.dataset.phase !== "open"; });
        }
        return;
      }
      if (response.status === 429) {
        status.textContent = data.error || "Esta red alcanzó temporalmente el límite de participación.";
        voteLocked = false;
        document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = main.dataset.phase !== "open"; });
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
      status.textContent = "No pudimos preparar o registrar la boleta segura. Actualiza la página e intenta nuevamente.";
      voteLocked = false;
      if (main.dataset.phase === "open") document.querySelectorAll("[data-key]").forEach((item) => { item.disabled = false; });
    }
  }));
}
