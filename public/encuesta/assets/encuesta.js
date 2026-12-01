const allowedSources = new Set(["facebook", "instagram", "x", "tiktok", "whatsapp"]);
const form = document.querySelector("#survey-form");
const question = document.querySelector("#survey-question");
const candidateOptions = document.querySelector("#candidate-options");
const secondaryOptions = document.querySelector("#secondary-options");
const submitButton = document.querySelector("#submit-button");
const loadingState = document.querySelector("#loading-state");
const errorState = document.querySelector("#error-state");
const successState = document.querySelector("#success-state");
let survey = null;

function sourceFromUrl() {
  const params = new URLSearchParams(location.search);
  if (!params.has("utm_source")) return "direct";
  const value = (params.get("utm_source") || "").toLowerCase();
  return allowedSources.has(value) ? value : "unknown";
}

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const swap = random[0] % (index + 1);
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function optionInput(option, type, position = 0) {
  const wrapper = document.createElement("div");
  wrapper.className = type === "candidate" ? "candidate-option" : "secondary-option";
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "survey-option";
  input.id = `option-${option.id}`;
  input.value = option.id;
  const label = document.createElement("label");
  label.htmlFor = input.id;

  if (type === "candidate") {
    const image = document.createElement("img");
    image.src = option.imageUrl;
    image.alt = `Ilustración editorial de ${option.label}`;
    image.width = 1122;
    image.height = 1402;
    const naturallyFacesRight = option.label.startsWith("Mariana");
    const shouldFaceRight = position === 0;
    image.classList.toggle("mirror", naturallyFacesRight !== shouldFaceRight);
    const name = document.createElement("span");
    name.className = "candidate-name";
    const strong = document.createElement("strong");
    strong.textContent = option.label;
    const mark = document.createElement("span");
    mark.className = "radio-mark";
    mark.setAttribute("aria-hidden", "true");
    name.append(strong, mark);
    label.append(image, name);
  } else {
    const mark = document.createElement("span");
    mark.className = "radio-mark";
    mark.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = option.label;
    label.append(mark, text);
  }
  wrapper.append(input, label);
  return wrapper;
}

async function trackTraffic() {
  try {
    await fetch("/api/traffic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: sourceFromUrl() }),
      keepalive: true
    });
  } catch {
    // El sondeo sigue disponible si la métrica agregada falla.
  }
}

async function loadSurvey() {
  trackTraffic();
  try {
    const response = await fetch("/api/surveys/current", { cache: "no-store" });
    if (!response.ok) throw new Error("survey_unavailable");
    survey = await response.json();
    question.textContent = survey.question;
    const candidates = shuffle(survey.options.filter((option) => option.imageUrl));
    const secondary = survey.options.filter((option) => !option.imageUrl);
    candidates.forEach((option, index) => candidateOptions.append(optionInput(option, "candidate", index)));
    secondary.forEach((option) => secondaryOptions.append(optionInput(option, "secondary")));
    loadingState.hidden = true;
    form.hidden = false;
  } catch {
    loadingState.hidden = true;
    errorState.hidden = false;
    question.textContent = "Sondeo temporalmente no disponible";
  }
}

form.addEventListener("change", () => {
  submitButton.disabled = !form.elements["survey-option"].value;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const optionId = form.elements["survey-option"].value;
  if (!survey || !optionId) return;
  submitButton.disabled = true;
  submitButton.textContent = "Enviando…";
  try {
    const response = await fetch("/api/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ surveyId: survey.id, optionId })
    });
    if (!response.ok) throw new Error("response_rejected");
    form.hidden = true;
    successState.hidden = false;
    successState.focus();
  } catch {
    submitButton.disabled = false;
    submitButton.textContent = "Intentar nuevamente →";
    errorState.querySelector("strong").textContent = "No pudimos enviar tu respuesta.";
    errorState.querySelector("span").textContent = "Tu selección no se guardó. Intenta de nuevo.";
    errorState.hidden = false;
  }
});

loadSurvey();
