function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

const brand = {
  tagline: "Medimos. Leemos. Movilizamos. Ganamos.",
  claim: "No fabricamos escenarios. Detectamos oportunidades reales.",
  email: "contacto@aguaincendio.mx",
  phone: "+52 81 3281 0684",
  whatsapp: "https://wa.me/528132810684"
};

const navItems = [
  ["/careos", "Careos", "careos"],
  ["/encuestas", "Encuestas", "encuestas"],
  ["/termometro-nl", "Termómetro NL", "termometro"],
  ["/servicios", "Servicios", "servicios"],
  ["/analisis", "Análisis", "analisis"],
  ["/contacto", "Contacto", "contacto"]
];

const surveys = [
  ["Seguridad: la preocupación que no baja", "Zona Metropolitana de Monterrey", "Noviembre 2026", "62%", "nombra la inseguridad como el principal problema de su colonia.", "1,200 entrevistas en vivienda"],
  ["Agua: quién carga con la culpa", "Monterrey", "Octubre 2026", "48%", "responsabiliza al gobierno estatal por las fallas en el servicio.", "800 entrevistas en vivienda"],
  ["Movilidad: lo que cuesta llegar al trabajo", "Apodaca y Escobedo", "Septiembre 2026", "1 h 40", "es el tiempo promedio diario de traslado que reportan los encuestados.", "600 entrevistas en vivienda"],
  ["Alcaldes: aprobación al primer año", "Guadalupe", "Agosto 2026", "41%", "aprueba el trabajo del gobierno municipal; 37% lo reprueba.", "600 entrevistas en vivienda"],
  ["Voto joven: entre el enojo y la abstención", "San Nicolás de los Garza", "Julio 2026", "3 de 10", "jóvenes de 18 a 29 años dicen que seguro irán a votar.", "500 entrevistas en vivienda"],
  ["Servicios públicos: baches primero", "Santa Catarina", "Junio 2026", "55%", "pide pavimentación antes que cualquier otra obra municipal.", "500 entrevistas en vivienda"]
];

const services = [
  ["encuestas", "ENCUESTA CARA A CARA", "Del universo y la muestra al plan de campo por sección, el levantamiento y el análisis. Cada entrevista queda registrada con encuestador, sección, fecha y hora."],
  ["telefonica", "ENCUESTA TELEFÓNICA", "Medición rápida para seguimiento semanal o mensual de aprobación, posicionamiento y tendencias. Es la metodología del Termómetro NL."],
  ["fundamentacion", "FUNDAMENTACIÓN TERRITORIAL", "Qué secciones ganar, cuáles no pelear y cuántos líderes hacen falta: metas, estructura y curva de reclutamiento hasta el cierre."],
  ["estructura", "ESTRUCTURA TERRITORIAL", "Detectamos líderes naturales, activamos promotores y montamos células que existen, se mueven y responden."],
  ["estrategia", "ESTRATEGIA ELECTORAL INTEGRAL", "Del diagnóstico al cierre: narrativa, posicionamiento, plan por fases y control de territorio."],
  ["contenido", "CONTENIDO Y REDES", "Guiones, ganchos, textos por plataforma y piezas derivadas; estrategia de redes para aspirantes y gobiernos."],
  ["gobiernos", "GOBIERNOS E IMAGEN PÚBLICA", "Evaluación de gestión, imagen y reputación, y manejo de crisis."]
];

const articles = [
  ["Territorio", "28 de noviembre de 2026", "La elección municipal se gana en 40 secciones, no en 400", "Repartir esfuerzo parejo es la forma más cara de perder. Cómo se elige dónde sí pelear."],
  ["Método", "19 de noviembre de 2026", "Por qué tu encuesta telefónica te está mintiendo", "Quién contesta el teléfono no es quien vota. La diferencia entre medir y adivinar."],
  ["Lectura de datos", "10 de noviembre de 2026", "El enojo por el agua no tiene dueño todavía", "Hay un tema que mueve a todo el estado y ningún actor lo ha capitalizado. Por ahora."],
  ["Método", "2 de noviembre de 2026", "Conocimiento no es intención de voto", "Que te ubiquen no significa que te elijan. Los tres números que sí importan al arrancar."]
];

const photos = [1, 4, 5, 6, 7, 8, 9];
const photoAlt = {
  1: "Equipo de encuestadoras de AguaIncendio con chalecos e identificación en una colonia de Nuevo León",
  4: "Dos encuestadoras de AguaIncendio con chalecos durante un recorrido en campo, Nuevo León",
  5: "Encuestadora de AguaIncendio registra una entrevista cara a cara en la puerta de una vivienda",
  6: "Equipo de encuestadoras de AguaIncendio con sombreros y chalecos en un camino de Nuevo León",
  7: "Encuestadora de AguaIncendio recorre una calle al pie de las montañas de Nuevo León",
  8: "Cinco encuestadoras de AguaIncendio con chalecos en un recorrido territorial, Nuevo León",
  9: "Equipo de encuestadoras de AguaIncendio con identificación y material de campo en Nuevo León"
};

function navLink([href, label, key], active) {
  return `<a href="${href}"${active === key ? ' aria-current="page"' : ""}>${label}</a>`;
}

function layout({ title, description, active = "", content, canonical = "/" }) {
  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#111214">
  <meta property="og:site_name" content="AguaIncendio">
  <meta property="og:locale" content="es_MX">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="https://aguaincendio.mx${canonical}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="https://aguaincendio.mx${canonical}">
  <link rel="icon" href="/aguaincendio/lovable/logo-emblem.webp" type="image/webp">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Unbounded:wght@600;700;800&display=swap">
  <link rel="stylesheet" href="/aguaincendio/site.css">
</head>
<body>
  <a class="skip-link" href="#contenido">Saltar al contenido</a>
  <header class="site-header"><div class="header-inner">
    <a class="brand" href="/" aria-label="AguaIncendio, inicio"><img src="/aguaincendio/lovable/logo-emblem.webp" alt="" width="164" height="192"><span>AGUAINCENDIO</span></a>
    <nav id="site-nav" aria-label="Navegación principal">${navItems.map((item) => navLink(item, active)).join("")}</nav>
    <a class="button button-fire header-cta" href="/contacto">Cotiza tu encuesta</a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Abrir menú"><span></span><span></span><span></span></button>
  </div></header>
  <main id="contenido">${content}</main>
  <footer class="site-footer">
    <div class="container footer-grid">
      <div><img class="footer-logo" src="/aguaincendio/lovable/logo-full.webp" alt="AguaIncendio" loading="lazy"><p class="footer-tagline">${brand.tagline}</p><p>Casa encuestadora y consultoría política.<br>Nuevo León, México.</p></div>
      <nav aria-label="Pie de página"><h2>Secciones</h2>${[["/", "Inicio", ""], ...navItems].map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}<a href="/careos/reglas">Reglas de los careos</a></nav>
      <div><h2>Contacto</h2><a href="mailto:${brand.email}">${brand.email}</a><a href="${brand.whatsapp}" target="_blank" rel="noopener">WhatsApp ${brand.phone}</a><h2 class="footer-social-title">@AguaIncendioMX</h2><div class="social"><a href="https://www.facebook.com/AguaIncendioMX" target="_blank" rel="noopener">Facebook</a><a href="https://www.instagram.com/AguaIncendioMX" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@AguaIncendioMX" target="_blank" rel="noopener">TikTok</a></div></div>
    </div>
    <div class="container footer-bottom"><p>© 2026 AguaIncendio.</p><a href="/aviso-de-privacidad">Aviso de privacidad</a></div>
  </footer>
  <a class="whatsapp-float" href="${brand.whatsapp}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">WA</a>
  <script src="/aguaincendio/site.js" defer></script>
</body>
</html>`;
}

function eyebrow(text, demo = false) {
  return `<p class="eyebrow">${text}${demo ? ' <span class="demo-badge">DEMO</span>' : ""}</p>`;
}

function pageHero(eyebrowText, title, lead, demo = false, extraClass = "") {
  return `<section class="page-hero ${extraClass}"><div class="container">${eyebrow(eyebrowText, demo)}<h1>${title}</h1><p>${lead}</p></div></section>`;
}

function surveyCard(item, home = false) {
  const [title, place, date, stat, finding, sample] = item;
  return `<article class="survey-card"><div class="card-meta"><span>${esc(date)}</span>${home ? "" : '<span class="demo-badge">DEMO</span>'}</div><p class="survey-stat">${esc(stat)}</p><p class="survey-finding">${esc(finding)}</p><h3>${esc(title)}</h3>${place ? `<p class="survey-place">${esc(place)}${sample ? ` · ${esc(sample)}` : ""}</p>` : ""}</article>`;
}

function bars(items) {
  return `<div class="bars">${items.map(([label, value]) => `<div class="bar"><div><span>${esc(label)}</span><b>${value}%</b></div><i><span style="width:${value}%"></span></i></div>`).join("")}</div>`;
}

export function homePage() {
  const homeSurveys = [
    ["Linares: tendencias rumbo a 2027", "", "NOVIEMBRE 2026", "52%", "nombra la seguridad como el principal problema del municipio.", ""],
    ["Monterrey, Distrito Local 2", "", "AGOSTO 2026", "31%", "dice que el principal problema es el drenaje sanitario; la inseguridad queda en 15%.", ""],
    ["San Nicolás, Distrito Local 10", "", "MAYO 2026", "35%", "señala los baches como el principal problema del municipio.", ""]
  ];
  return layout({
    title: "AguaIncendio — Encuestas y consultoría política en Nuevo León",
    description: "Datos territoriales de Nuevo León: careos semanales, encuestas cara a cara y estrategia para aspirantes, candidatos y gobiernos municipales.",
    canonical: "/",
    content: `
      <section class="home-lead"><div class="container"><p class="brand-tagline">${brand.tagline}</p><div id="featured-careo" class="featured-careo" aria-live="polite"><div class="careo-loading">Cargando el careo de la semana…</div></div></div></section>
      <section class="figures"><div class="container"><p class="section-label">Así medimos</p><dl><div><dt>entrevistas cara a cara en vivienda, cada una auditable</dt><dd>+5,000</dd></div><div><dt>con selección aleatoria del entrevistado dentro de la casa</dt><dd>100%</dd></div><div><dt>de nivel de confianza en cada estudio</dt><dd>95%</dd></div></dl><p class="figures-note">11 encuestas · 10 municipios · más de 500 secciones electorales. Cada entrevista queda registrada con encuestador, sección, fecha y hora.</p></div></section>
      <section class="section"><div class="container"><div class="section-head"><div>${eyebrow("Encuestas")}<h2>Lo último que medimos</h2></div><a class="text-link" href="/encuestas">Ver todas →</a></div><div class="card-grid">${homeSurveys.map((item) => surveyCard(item, true)).join("")}</div><p class="section-note">AguaIncendio publica un dato por estudio. La publicación completa se reserva por política de confidencialidad profesional con nuestros clientes.</p></div></section>
      <section class="section surface"><div class="container two-columns"><div>${eyebrow("Termómetro NL", true)}<h2>Qué le duele a Nuevo León, municipio por municipio</h2><p>Un corte mensual de las preocupaciones que mueven al estado. El dato antes que la opinión.</p><a class="button button-outline" href="/termometro-nl">Ver el Termómetro →</a></div><article class="panel"><h3>Principal preocupación (% de menciones)</h3><p class="muted">Corte de noviembre 2026 · datos de ejemplo</p>${bars([["Inseguridad", 62], ["Agua", 47], ["Movilidad y transporte", 41], ["Costo de vida", 35], ["Calidad del aire", 28]])}</article></div></section>
      <section class="section"><div class="container">${eyebrow("Por qué AguaIncendio")}<h2>${brand.claim}</h2><p class="section-intro">Un método en cinco pasos. Sin atajos y sin números a modo.</p><div class="method-layout"><img src="/aguaincendio/lovable/field-1.webp" alt="${photoAlt[1]}" loading="lazy"><ol class="method-list">${[["Escuchamos", "Vamos a la calle. Cara a cara, colonia por colonia, sin filtros de escritorio."], ["Diagnosticamos", "Separamos el ruido del dato. Qué duele, a quién y dónde."], ["Diseñamos", "Convertimos el diagnóstico en mensaje, ruta territorial y metas medibles."], ["Acompañamos", "Operamos contigo en campo. La estrategia no se entrega en PDF y adiós."], ["Ajustamos", "Medimos de nuevo y corregimos. Lo que no mueve votos, se quita."]].map(([step, text], i) => `<li><span>0${i + 1}</span><h3>${step}</h3><p>${text}</p></li>`).join("")}</ol></div></div></section>
      <section class="section surface"><div class="container"><h2>Así se ve el campo</h2><p class="section-intro">Encuestadores propios, con chaleco e identificación, tocando puerta por puerta en cada sección. No subcontratamos el campo.</p><div class="field-gallery">${photos.map((id) => `<figure><img src="/aguaincendio/lovable/field-${id}.webp" alt="${photoAlt[id]}" loading="lazy"></figure>`).join("")}</div></div></section>
      <section class="section"><div class="container"><div class="section-head"><div>${eyebrow("Servicios")}<h2>Del dato a la urna</h2></div><a class="text-link" href="/servicios">Ver servicios →</a></div><div class="service-grid">${services.map(([key, title, text]) => `<article><span class="service-icon">↗</span><h3>${title}</h3><p>${text}</p><a class="button button-fire" href="/contacto?servicio=${key}">Cotiza este servicio</a></article>`).join("")}</div><a class="button button-fire section-cta" href="/contacto">Cotiza tu encuesta</a></div></section>
      <section class="lead-section"><div class="container two-columns"><div><p class="eyebrow dark">Guía gratuita · PDF <span class="demo-badge">Archivo DEMO</span></p><h2>7 errores que hacen perder una campaña municipal</h2><ul><li>Los errores de arranque que ya no se corrigen en campaña.</li><li>Qué medir antes de gastar el primer peso.</li><li>Cómo saber si tu estructura existe o solo está en la lista.</li></ul></div><div class="lead-card"><h3>Hablemos de tu proyecto</h3><p>Cuéntanos qué necesitas medir, construir o movilizar.</p><a class="button button-dark" href="/contacto">Iniciar conversación</a></div></div></section>`
  });
}

export function careosPage() {
  return layout({ title: "Careos — AguaIncendio", description: "Careos en Nuevo León: vota, mira el ranking en vivo y revisa los sondeos cerrados.", active: "careos", canonical: "/careos", content: `${pageHero("Careos", "El dato se mueve en tiempo real", "Vota en los sondeos abiertos y revisa los resultados de cada careo.")}<section class="section"><div class="container"><div id="careos-list" class="careos-list" aria-live="polite"><div class="careo-loading">Cargando careos…</div></div><p class="section-note"><a class="text-link" href="/careos/reglas">Consulta las reglas de los careos</a></p></div></section>` });
}

export function surveysPage() {
  return layout({ title: "Encuestas — AguaIncendio", description: "Encuestas cara a cara en Nuevo León: seguridad, agua, movilidad y evaluación de gobiernos municipales.", active: "encuestas", canonical: "/encuestas", content: `${pageHero("Encuestas", "Lo que Nuevo León contesta cuando le preguntas de frente", "Levantamientos cara a cara en vivienda. Cada ficha dice dónde, cuándo y a cuántos. Las de esta versión son de ejemplo.", true)}<section class="section"><div class="container"><div class="card-grid">${surveys.map((item) => surveyCard(item)).join("")}</div><div class="wide-cta"><div><h2>¿Necesitas medir tu municipio?</h2><p>Dinos qué quieres saber y armamos la muestra.</p></div><a class="button button-fire" href="/contacto">Cotiza tu encuesta</a></div></div></section>` });
}

export function thermometerPage() {
  return layout({ title: "Termómetro NL — AguaIncendio", description: "Medición telefónica y mensual de las preocupaciones de Nuevo León, municipio por municipio.", active: "termometro", canonical: "/termometro-nl", content: `${pageHero("Termómetro NL", "La temperatura de Nuevo León, con número", "Una medición telefónica y mensual de lo que preocupa al estado y dónde aprieta más. Los datos de esta versión son de ejemplo.", true)}<section class="section"><div class="container two-columns align-start"><article class="panel"><h2>Principal preocupación</h2><p class="muted">% de menciones · Corte de noviembre 2026 · DEMO</p>${bars([["Inseguridad", 62], ["Agua", 47], ["Movilidad y transporte", 41], ["Costo de vida", 35], ["Calidad del aire", 28]])}</article><article class="panel"><h2>Índice de malestar por municipio</h2><p class="muted">Escala de 0 a 100 · Corte de noviembre 2026 · DEMO</p>${bars([["García", 78], ["Juárez", 74], ["Monterrey", 69], ["Escobedo", 63], ["Guadalupe", 61], ["Apodaca", 58], ["Santa Catarina", 54], ["San Nicolás", 49], ["San Pedro", 37]])}</article></div></section>` });
}

export function servicesPage() {
  return layout({ title: "Servicios — AguaIncendio", description: "Encuesta cara a cara y telefónica, estrategia electoral, estructura territorial, contenido e imagen pública en Nuevo León.", active: "servicios", canonical: "/servicios", content: `${pageHero("Servicios", "Del dato a la urna, sin intermediarios", `${brand.claim} Trabajamos con aspirantes, candidatos y gobiernos municipales de Nuevo León.`)}<section class="section"><div class="container"><div class="service-grid service-grid-wide">${services.map(([key, title, text], i) => `<article>${i === 0 ? `<img class="service-photo" src="/aguaincendio/lovable/field-5.webp" alt="${photoAlt[5]}" loading="lazy">` : i === 3 ? `<img class="service-photo" src="/aguaincendio/lovable/field-8.webp" alt="${photoAlt[8]}" loading="lazy">` : '<span class="service-icon">↗</span>'}<h2>${title}</h2><p>${text}</p><a class="button button-fire" href="/contacto?servicio=${key}">Cotiza este servicio</a></article>`).join("")}</div><div class="method-note"><h2>Por qué ponderamos contra el voto oficial</h2><p>Muchas casas publican la muestra cruda, tal como la gente dice que votó. Nosotros ponderamos contra el cómputo oficial del IEEPCNL. Sin esa corrección, un estudio puede mentirle al cliente.</p><p>Cada entrevista queda registrada con encuestador, sección, fecha y hora. Todo estudio es auditable.</p></div></div></section>` });
}

export function analysisPage() {
  return layout({ title: "Análisis — AguaIncendio", description: "Lectura política de los datos de Nuevo León: territorio, método y lo que los números sí dicen.", active: "analisis", canonical: "/analisis", content: `${pageHero("Análisis", "El dato solo no gana. Hay que saber leerlo", "Lecturas cortas y con posición sobre lo que mueve a Nuevo León. Los textos de esta versión son de ejemplo.", true)}<section class="section"><div class="container"><div class="article-list">${articles.map(([tag, date, title, excerpt]) => `<article><div><b>${tag}</b><span>${date}</span></div><div><h2>${title}</h2><p>${excerpt}</p></div></article>`).join("")}</div></div></section>` });
}

export function contactPage() {
  return layout({ title: "Cotiza tu encuesta — AguaIncendio", description: "Cotiza una encuesta o pide consultoría política en Nuevo León. Escríbenos por WhatsApp o correo.", active: "contacto", canonical: "/contacto", content: `<section class="contact-hero"><img src="/aguaincendio/lovable/field-7.webp" alt="${photoAlt[7]}"><div class="contact-shade"></div><div class="container">${eyebrow("Contacto")}<h1>Cotiza tu encuesta</h1><p>Dinos quién eres y qué necesitas saber. Sin compromiso y sin rodeos.</p></div></section><section class="section"><div class="container contact-layout"><div><h2>Hablemos de tu proyecto</h2><p>Elige el canal que prefieras. Respondemos con absoluta confidencialidad.</p><div class="contact-actions"><a class="button button-fire" href="${brand.whatsapp}" target="_blank" rel="noopener">Escribir por WhatsApp</a><a class="button button-outline" href="mailto:${brand.email}">Enviar correo</a></div></div><aside><h2>Contacto directo</h2><p>WhatsApp<br><a href="${brand.whatsapp}" target="_blank" rel="noopener">${brand.phone}</a></p><p>Correo<br><a href="mailto:${brand.email}">${brand.email}</a></p><h2>Redes</h2><div class="social"><a href="https://www.facebook.com/AguaIncendioMX" target="_blank" rel="noopener">Facebook</a><a href="https://www.instagram.com/AguaIncendioMX" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@AguaIncendioMX" target="_blank" rel="noopener">TikTok</a></div></aside></div></section>` });
}

export function privacyPage() {
  const items = [
    ["Qué datos recibimos", "Nombre, correo, número de WhatsApp, perfil, municipio y el mensaje que escribas. En los careos guardamos un identificador anónimo de tu dispositivo para contar un voto por persona."],
    ["Para qué los usamos", "Para responder tu solicitud, enviarte el material que pediste y contactarte sobre nuestros servicios."],
    ["Con quién los compartimos", "No vendemos ni compartimos tus datos con terceros, salvo obligación legal."],
    ["Tus derechos", `Puedes pedir acceso, corrección o eliminación de tus datos escribiendo a ${brand.email}.`]
  ];
  return layout({ title: "Aviso de privacidad — AguaIncendio", description: "Cómo AguaIncendio trata los datos personales que recibe en este sitio.", canonical: "/aviso-de-privacidad", content: `${pageHero("Legal", "Aviso de privacidad", "Cómo tratamos la información que recibimos en este sitio.")}<section class="section"><div class="container legal-copy">${items.map(([title, text]) => `<section><h2>${title}</h2><p>${text}</p></section>`).join("")}</div></section>` });
}

export function careoRulesPage() {
  return layout({ title: "Reglas de los careos — AguaIncendio", description: "Cómo funcionan los careos abiertos de AguaIncendio.", active: "careos", canonical: "/careos/reglas", content: `${pageHero("Careos", "Reglas de participación", "Cómo se abren, cuentan y cierran los careos de AguaIncendio.")}<section class="section"><div class="container legal-copy"><section><h2>Participación abierta</h2><p>Cada careo es un sondeo abierto en línea. Los resultados muestran la participación registrada dentro de este sitio.</p></section><section><h2>Un voto por dispositivo</h2><p>El sistema asigna un identificador anónimo para impedir votos repetidos en el mismo careo. Los intentos automatizados están sujetos a límites de uso.</p></section><section><h2>Fechas</h2><p>Cada página muestra su apertura, cierre y conteo en tiempo real. Al terminar, el careo permanece disponible como archivo.</p></section></div></section>` });
}
