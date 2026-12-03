const main = document.querySelector("main[data-slug]");
const slug = main?.dataset.slug;
const status = document.querySelector("#status");
const results = document.querySelector("#public-results");
const resultTotal = document.querySelector("#result-total");
const video = document.querySelector(".video-matchup video");
const soundToggle = document.querySelector(".sound-toggle");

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
    resultTotal.textContent = `${data.totalVotes.toLocaleString("es-MX")} ${data.totalVotes === 1 ? "voto" : "votos"}`;
    results.innerHTML = data.candidates.map((candidate) => `<article class="row"><b>${escapeHtml(candidate.name)}</b><span class="bar"><i style="width:${candidate.percentage}%"></i></span><span>${candidate.count.toLocaleString("es-MX")} · ${candidate.percentage}%</span></article>`).join("");
  } catch {
    if (!results.children.length || results.textContent.includes("Consultando")) results.innerHTML = "<p>No pudimos actualizar los resultados en este momento.</p>";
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
  loadResults();
  setInterval(() => { if (!document.hidden) loadResults(); }, 3000);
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
