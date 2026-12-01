function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

const social = `
  <a href="https://www.facebook.com/AguaIncendioMX" rel="noopener" target="_blank">Facebook</a>
  <a href="https://www.instagram.com/AguaIncendioMX" rel="noopener" target="_blank">Instagram</a>
  <a href="https://www.tiktok.com/@AguaIncendioMX" rel="noopener" target="_blank">TikTok</a>`;

function layout({ title, description, active = "", content }) {
  const nav = (href, label, key) => `<a href="${href}"${active === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#111214">
  <link rel="icon" href="/aguaincendio/logo.jpg">
  <link rel="stylesheet" href="/aguaincendio/site.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="/" aria-label="AguaIncendio, inicio"><img src="/aguaincendio/logo.jpg" alt="AguaIncendio"></a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menú</button>
    <nav id="site-nav" aria-label="Navegación principal">
      ${nav("/", "Inicio", "home")}
      ${nav("/cont%C3%A1ctanos", "Contáctanos", "contact")}
      ${nav("/blog", "Blog", "blog")}
    </nav>
  </header>
  ${content}
  <footer class="site-footer">
    <div><img src="/aguaincendio/logo.jpg" alt=""><p>Datos que iluminan.<br>Estrategia que gana.</p></div>
    <div><b>Contacto</b><a href="mailto:alfonso.robledo@aguaincendio.mx">alfonso.robledo@aguaincendio.mx</a><a href="tel:+528132810684">+52 81 3281 0684</a></div>
    <div><b>Conéctate con nosotros</b>${social}</div>
    <small>Copyright © 2025 AguaIncendio · Todos los derechos reservados.</small>
  </footer>
  <script src="/aguaincendio/site.js" defer></script>
</body>
</html>`;
}

export function homePage() {
  return layout({
    title: "Encuestas Cara a Cara: Precisión en Política",
    description: "AguaIncendio convierte datos, territorio y narrativa en poder político real.",
    active: "home",
    content: `<main>
      <section class="hero">
        <iframe src="https://player.vimeo.com/video/1112049718?h=783ccdbff9&autoplay=1&loop=1&autopause=0&muted=1&title=0&byline=0&portrait=0&controls=0" title="AguaIncendio" allow="autoplay; fullscreen" tabindex="-1"></iframe>
        <div class="hero-shade"></div>
        <div class="hero-content"><p class="kicker">Inteligencia política en territorio</p><h1>AguaIncendio</h1><p>Convertimos datos, territorio y narrativa en poder político real.</p><a class="cta" href="/cont%C3%A1ctanos">Ponte en contacto</a></div>
      </section>

      <section class="intro section-grid">
        <div><p class="kicker">¿Quiénes somos?</p><h2>Una firma hecha para líderes que no improvisan</h2></div>
        <div><p>AguaIncendio es una casa encuestadora y consultoría política con experiencia real en tierra, estrategia e inteligencia electoral.</p><p>Nacimos para poner orden donde hay ruido, verdad donde hay ocurrencias y rumbo donde hay confusión. Ayudamos a campañas, gobiernos y causas a tomar decisiones con información confiable, estructuras territoriales sólidas y mensajes que conectan.</p><p class="statement">No fabricamos escenarios. Detectamos oportunidades reales.</p></div>
      </section>

      <section class="services">
        <div class="section-heading"><p class="kicker">Nuestros servicios</p><h2>Medimos. Leemos.<br>Movilizamos. Ganamos.</h2><p>Transformamos la información en acción y las campañas en victorias.</p></div>
        <div class="service-grid">
          <article><img src="https://img1.wsimg.com/isteam/getty/1456749503/:/rs=w:1200,h:600,cg:true" alt="Análisis de información"><div><span>01</span><h3>Encuestas cara a cara con rigor metodológico</h3><p>Creamos estudios representativos, confiables y útiles para tomar decisiones estratégicas. Levantamos campo presencial, analizamos con visión política y entregamos recomendaciones accionables.</p></div></article>
          <article><img src="https://img1.wsimg.com/isteam/getty/2207519219/:/rs=w:1200,h:600,cg:true" alt="Trabajo territorial"><div><span>02</span><h3>Diseño y activación de redes territoriales</h3><p>Construimos estructuras que existen, se mueven y responden. Detectamos líderes naturales, activamos promotores y dejamos huella en cada sección electoral.</p></div></article>
          <article><img src="https://img1.wsimg.com/isteam/getty/868239158/:/rs=w:1350,m" alt="Estrategia electoral"><div><span>03</span><h3>Estrategia electoral integral</h3><p>Desde el diagnóstico hasta el cierre de campaña: narrativa, posicionamiento, activaciones y control total de territorio.</p></div></article>
        </div>
        <div class="complements"><b>Servicios complementarios</b><span>Consultoría en gobiernos y políticas públicas</span><span>Análisis de imagen y reputación política</span><span>Manejo de crisis y asuntos públicos</span></div>
      </section>

      <section class="method">
        <div class="section-heading"><p class="kicker">Nuestro método</p><h2>No improvisamos.</h2></div>
        <ol><li><b>Escuchamos</b><span>Atentamente tu contexto político y objetivos reales.</span></li><li><b>Diagnosticamos</b><span>Con datos duros y escucha territorial.</span></li><li><b>Diseñamos</b><span>Una estrategia viable, clara y contundente.</span></li><li><b>Acompañamos</b><span>La ejecución en tierra, aire y redes.</span></li><li><b>Ajustamos</b><span>En tiempo real para mantener el rumbo.</span></li></ol>
      </section>

      <section class="closing"><p class="kicker">Hablemos de lo que necesitas</p><h2>Una ruta clara empieza con una conversación honesta.</h2><p>Cuéntanos en qué etapa estás: si necesitas medir, reposicionar, conectar o construir desde cero.</p><div class="trust"><span>Sin compromiso</span><span>Respuesta en menos de 24 horas</span><span>Confidencialidad total</span></div><a class="cta" href="/cont%C3%A1ctanos">Iniciar conversación</a></section>
    </main>`
  });
}

export function contactPage() {
  return layout({
    title: "Contáctanos | AguaIncendio",
    description: "Habla con AguaIncendio sobre encuestas, estrategia política y territorio.",
    active: "contact",
    content: `<main class="inner-page"><section class="page-hero"><p class="kicker">Contacto directo</p><h1>Datos que iluminan.<br>Estrategia que gana.</h1><p>Cuéntanos qué necesitas medir, construir o movilizar. Respondemos con absoluta confidencialidad.</p></section><section class="contact-cards"><a href="mailto:alfonso.robledo@aguaincendio.mx"><span>Correo</span><b>alfonso.robledo@aguaincendio.mx</b></a><a href="tel:+528132810684"><span>Teléfono</span><b>+52 81 3281 0684</b></a><a href="https://wa.me/528132810684" target="_blank" rel="noopener"><span>WhatsApp</span><b>Iniciar conversación</b></a></section></main>`
  });
}

const posts = [
  { slug: "¿cómo-saber-si-tu-encuesta-sirve-1", title: "Cómo saber si tu estructura territorial existe realmente", summary: "Una guía brutalmente honesta para candidatos que no quieren sorpresas el día de la elección.", image: "https://img1.wsimg.com/isteam/ip/5fc9c2a4-d3d0-4b44-8639-2c3ca6a6b38a/La-interpretacion-del-concepto-se-ha-polariza.jpeg", date: "1 de septiembre de 2025" },
  { slug: "¿cómo-saber-si-tu-encuesta-sirve", title: "¿Cómo saber si tu encuesta sirve?", summary: "No todas las encuestas están hechas para ganar.", image: "https://img1.wsimg.com/isteam/stock/V8895Az", date: "1 de septiembre de 2025" }
];

export function blogPage() {
  const cards = posts.map((post) => `<a class="post-card" href="/blog/f/${encodeURIComponent(post.slug)}"><img src="${post.image}" alt=""><div><span>${post.date}</span><h2>${esc(post.title)}</h2><p>${esc(post.summary)}</p><b>Leer artículo</b></div></a>`).join("");
  return layout({ title: "Blog | AguaIncendio", description: "Ideas sobre encuestas, territorio y estrategia política.", active: "blog", content: `<main class="inner-page"><section class="page-hero"><p class="kicker">Blog</p><h1>Información que mueve decisiones.</h1><p>Lecturas breves para campañas y liderazgos que prefieren datos a ocurrencias.</p></section><section class="post-grid">${cards}</section></main>` });
}

export function blogPostPage(slug) {
  const post = posts.find((item) => item.slug === slug);
  if (!post) return null;
  return layout({ title: post.title, description: post.summary, active: "blog", content: `<main class="article-page"><a class="back" href="/blog">Volver al blog</a><p class="kicker">${post.date}</p><h1>${esc(post.title)}</h1><p class="article-lede">${esc(post.summary)}</p><img class="article-image" src="${post.image}" alt=""><div class="article-body"><p>Una estrategia política útil empieza por distinguir entre lo que parece funcionar y lo que puede comprobarse en territorio.</p><p>La información debe convertirse en decisiones: mediciones verificables, responsables identificados, cobertura real y capacidad de reacción. Si una encuesta o estructura no ayuda a decidir qué hacer mañana, todavía no está cumpliendo su propósito.</p><blockquote>No se trata de acumular reportes. Se trata de detectar oportunidades reales y actuar a tiempo.</blockquote><p>En AguaIncendio analizamos cada proyecto desde el contexto, el territorio y los objetivos reales de quien toma las decisiones.</p><a class="cta" href="/cont%C3%A1ctanos">Hablemos de tu proyecto</a></div></main>` });
}
