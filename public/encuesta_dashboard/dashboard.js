const loginView = document.querySelector("#login-view");
const dashboardView = document.querySelector("#dashboard-view");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const logoutButton = document.querySelector("#logout-button");
const formatter = new Intl.NumberFormat("es-MX");

function empty(container, message) {
  const item = document.createElement("div");
  item.className = "empty";
  item.textContent = message;
  container.append(item);
}

function bar(container, label, value, percentage, suffix = "") {
  const item = document.createElement("div");
  item.className = "bar-item";
  const name = document.createElement("span");
  name.className = "bar-label";
  name.textContent = label;
  const track = document.createElement("span");
  track.className = "track";
  const fill = document.createElement("i");
  fill.className = "fill";
  fill.style.setProperty("--size", `${Math.max(0, Math.min(100, percentage))}%`);
  track.append(fill);
  const number = document.createElement("span");
  number.className = "bar-value";
  number.textContent = `${formatter.format(value)}${suffix}`;
  item.append(name, track, number);
  container.append(item);
}

function render(summary) {
  document.querySelector("#total-visits").textContent = formatter.format(summary.totalVisits);
  document.querySelector("#total-responses").textContent = formatter.format(summary.totalResponses);
  const observed = summary.totalVisits ? (summary.totalResponses / summary.totalVisits) * 100 : 0;
  document.querySelector("#response-rate").textContent = `${observed.toFixed(1)}%`;
  const mode = document.querySelector("#data-mode");
  mode.textContent = summary.demo ? "Datos de demostración" : "Datos reales agregados";

  const results = document.querySelector("#results-chart");
  results.replaceChildren();
  summary.responseOptions.forEach((option) => bar(results, option.label, option.percentage, option.percentage, "%"));

  const sources = document.querySelector("#source-chart");
  sources.replaceChildren();
  const sourceMax = Math.max(1, ...summary.trafficBySource.map((item) => item.count));
  if (!summary.trafficBySource.length) empty(sources, "Aún no hay fuentes que alcancen el umbral de publicación.");
  summary.trafficBySource.forEach((item) => bar(sources, item.source, item.count, (item.count / sourceMax) * 100));
  document.querySelector("#threshold-note").textContent = `Por privacidad, sólo se muestran grupos con ${summary.threshold} visitas o más.`;

  const daily = document.querySelector("#daily-chart");
  daily.replaceChildren();
  const dayMax = Math.max(1, ...summary.dailyTraffic.map((item) => item.count));
  if (!summary.dailyTraffic.length) empty(daily, "La tendencia aparecerá cuando un día alcance el umbral de publicación.");
  summary.dailyTraffic.forEach((item) => {
    const day = document.createElement("div");
    day.className = "day";
    const value = document.createElement("strong");
    value.textContent = formatter.format(item.count);
    const column = document.createElement("i");
    column.style.setProperty("--size", `${Math.max(4, (item.count / dayMax) * 125)}px`);
    const label = document.createElement("span");
    label.textContent = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${item.day}T00:00:00Z`));
    day.append(value, column, label);
    daily.append(day);
  });
}

async function loadSummary() {
  const response = await fetch("/api/admin/summary", { cache: "no-store" });
  if (response.status === 401) {
    loginView.hidden = false;
    dashboardView.hidden = true;
    logoutButton.hidden = true;
    return false;
  }
  if (!response.ok) throw new Error("summary_unavailable");
  render(await response.json());
  loginView.hidden = true;
  dashboardView.hidden = false;
  logoutButton.hidden = false;
  return true;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  const button = loginForm.querySelector("button");
  button.disabled = true;
  button.textContent = "Verificando…";
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: loginForm.password.value })
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || "No fue posible iniciar sesión.");
    }
    loginForm.reset();
    await loadSummary();
  } catch (error) {
    loginError.textContent = error.message;
    loginError.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = "Entrar al panel";
  }
});

logoutButton.addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  await loadSummary();
});

loadSummary().catch(() => {
  loginView.hidden = false;
  loginError.textContent = "No fue posible conectar con el servidor.";
  loginError.hidden = false;
});
