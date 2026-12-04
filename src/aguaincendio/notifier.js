import nodemailer from "nodemailer";

function clean(value) {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

function failureType(reason) {
  const value = clean(reason).toLowerCase();
  if (/402|429|rate.?limit|quota|resource.?exhausted|payment.?required|prepayment|credits|billing/.test(value)) return "Créditos, cuota o facturación de Gemini";
  if (/401|403|api.?key|unauthorized|permission/.test(value)) return "Credenciales o permisos";
  if (/safety|moderation|policy|blocked|likeness/.test(value)) return "Revisión de seguridad de Gemini";
  if (/timeout|timed.?out|socket|network|fetch failed/.test(value)) return "Conexión o tiempo de espera";
  return "Error de generación";
}

function campaignLinks(config, slug) {
  const origin = String(config.publicOrigin || "https://aguaincendio.mx").replace(/\/$/, "");
  return {
    campaign: `${origin}/${slug}`,
    dashboard: `${origin}/${slug}_dashboard`
  };
}

export class EmailNotifier {
  constructor(config) {
    this.config = config;
    this.missingConfig = [
      ["AGUAINCENDIO_ALERT_EMAIL_TO", config.alertEmailTo],
      ["AGUAINCENDIO_SMTP_HOST", config.smtpHost],
      ["AGUAINCENDIO_SMTP_USER", config.smtpUser],
      ["AGUAINCENDIO_SMTP_PASSWORD", config.smtpPassword]
    ].filter(([, value]) => !value).map(([name]) => name);
    this.enabled = Boolean(config.alertEmailTo && config.smtpHost && config.smtpUser && config.smtpPassword);
    this.transport = this.enabled ? nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth: { user: config.smtpUser, pass: config.smtpPassword },
      disableFileAccess: true,
      disableUrlAccess: true
    }) : null;
  }

  async videoFailed({ slug, cityName, reason, occurredAt }) {
    const links = campaignLinks(this.config, slug);
    const type = failureType(reason);
    await this.transport.sendMail({
      from: this.config.alertEmailFrom || this.config.smtpUser,
      to: this.config.alertEmailTo,
      subject: `[AguaIncendio] ${type}: ${clean(cityName)}`,
      text: [
        "No se pudo generar el video de AguaIncendio.",
        "",
        `Ciudad: ${clean(cityName)}`,
        `Hora: ${occurredAt}`,
        `Tipo: ${type}`,
        `Error: ${clean(reason)}`,
        `Campaña: ${links.campaign}`,
        `Dashboard: ${links.dashboard}`,
        "",
        "El robot volverá a intentarlo automáticamente. No es necesario volver a subir las imágenes."
      ].join("\n")
    });
  }

  async videoRecovered({ slug, cityName, occurredAt }) {
    const links = campaignLinks(this.config, slug);
    await this.transport.sendMail({
      from: this.config.alertEmailFrom || this.config.smtpUser,
      to: this.config.alertEmailTo,
      subject: `[AguaIncendio] Video listo de ${clean(cityName)}`,
      text: [
        "El video se generó correctamente después del fallo anterior.",
        "",
        `Ciudad: ${clean(cityName)}`,
        `Hora: ${occurredAt}`,
        `Campaña: ${links.campaign}`,
        `Dashboard: ${links.dashboard}`
      ].join("\n")
    });
  }
}
