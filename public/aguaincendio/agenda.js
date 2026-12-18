const login = document.querySelector("#agenda-login");
const loginForm = login.querySelector("form");
const loginMessage = login.querySelector(".message");
const agenda = document.querySelector("#agenda");
const list = document.querySelector("#agenda-list");
const message = document.querySelector("#agenda-message");
const refresh = document.querySelector("#agenda-refresh");

const phaseLabels = { scheduled: "Programado", open: "Abierto", closed: "Cerrado" };

function localInputValue(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  return match ? match[1] : "";
}

function monterreyIso(value) {
  return value ? `${value}:00-06:00` : null;
}

function monterreyNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Monterrey",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date()).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}-06:00`;
}

function setMessage(text, error = false) {
  message.textContent = text;
  message.classList.toggle("error", error);
}

async function updateSchedule(slug, patch) {
  setMessage("Guardando…");
  const response = await fetch(`/api/aguaincendio/admin/${encodeURIComponent(slug)}/schedule`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo guardar el horario.");
  setMessage(`Horario de ${data.campaign.cityName} actualizado.`);
  await loadAgenda();
}

async function deleteCampaign(campaign) {
  const confirmation = window.prompt(
    `Esta acción retirará /${campaign.slug} y sus APIs públicas. Para confirmar, escribe exactamente: ${campaign.slug}`
  );
  if (confirmation === null) return;
  if (confirmation.trim() !== campaign.slug) throw new Error("No se eliminó: la confirmación no coincide con la URL.");
  setMessage(`Eliminando ${campaign.cityName}…`);
  const response = await fetch(`/api/aguaincendio/admin/${encodeURIComponent(campaign.slug)}`, { method: "DELETE" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo eliminar la campaña.");
  await loadAgenda();
  setMessage(`${campaign.cityName} fue eliminada. /${campaign.slug} ya no está disponible.`);
}

function campaignCard(campaign) {
  const card = document.createElement("article");
  card.className = "agenda-card";
  card.dataset.slug = campaign.slug;
  const heading = document.createElement("div");
  heading.className = "agenda-card-heading";
  const title = document.createElement("div");
  const city = document.createElement("h2");
  city.textContent = campaign.cityName;
  const question = document.createElement("p");
  question.textContent = campaign.title;
  title.append(city, question);
  const badge = document.createElement("strong");
  badge.className = `agenda-status ${campaign.phase}`;
  badge.textContent = phaseLabels[campaign.phase] || campaign.phase;
  heading.append(title, badge);

  const fields = document.createElement("div");
  fields.className = "agenda-fields";
  const openLabel = document.createElement("label");
  openLabel.textContent = "Abre";
  const openInput = document.createElement("input");
  openInput.type = "datetime-local";
  openInput.name = "opensAt";
  openInput.value = localInputValue(campaign.opensAt);
  openLabel.append(openInput);
  const closeLabel = document.createElement("label");
  closeLabel.textContent = "Cierra";
  const closeInput = document.createElement("input");
  closeInput.type = "datetime-local";
  closeInput.name = "closesAt";
  closeInput.value = localInputValue(campaign.closesAt);
  closeLabel.append(closeInput);
  fields.append(openLabel, closeLabel);

  const actions = document.createElement("div");
  actions.className = "agenda-actions";
  const buttons = [
    ["Guardar", "save"],
    ["Abrir ahora", "open"],
    ["Cerrar ahora", "close"],
    ["Quitar horario", "clear"],
    ["Eliminar", "delete"]
  ];
  for (const [text, action] of buttons) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    button.textContent = text;
    if (action === "delete") button.className = "agenda-delete";
    actions.append(button);
  }
  card.append(heading, fields, actions);
  card.addEventListener("click", async (event) => {
    const action = event.target.closest("button")?.dataset.action;
    if (!action) return;
    try {
      if (action === "save") await updateSchedule(campaign.slug, { opensAt: monterreyIso(openInput.value), closesAt: monterreyIso(closeInput.value) });
      if (action === "open") await updateSchedule(campaign.slug, { opensAt: null, closesAt: campaign.phase === "closed" ? null : campaign.closesAt });
      if (action === "close") await updateSchedule(campaign.slug, { opensAt: null, closesAt: monterreyNow() });
      if (action === "clear") await updateSchedule(campaign.slug, { opensAt: null, closesAt: null });
      if (action === "delete") await deleteCampaign(campaign);
    } catch (error) {
      setMessage(error.message, true);
    }
  });
  return card;
}

async function loadAgenda() {
  const response = await fetch("/api/aguaincendio/admin/schedule", { cache: "no-store" });
  if (response.status === 401) {
    login.hidden = false;
    agenda.hidden = true;
    return;
  }
  if (!response.ok) throw new Error("No se pudo cargar la agenda.");
  const data = await response.json();
  list.replaceChildren(...data.campaigns.map(campaignCard));
  login.hidden = true;
  agenda.hidden = false;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "Entrando…";
  const response = await fetch("/api/aguaincendio/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: new FormData(loginForm).get("password") })
  });
  if (!response.ok) {
    loginMessage.textContent = "Contraseña incorrecta.";
    return;
  }
  loginForm.reset();
  loginMessage.textContent = "";
  await loadAgenda();
});

refresh.addEventListener("click", () => loadAgenda().catch((error) => setMessage(error.message, true)));
loadAgenda().catch((error) => {
  loginMessage.textContent = error.message;
});
