import nodemailer from "nodemailer";

function clean(value) {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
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
    await this.transport.sendMail({
      from: this.config.alertEmailFrom || this.config.smtpUser,
      to: this.config.alertEmailTo,
      subject: `[AguaIncendio] Falló el video de ${clean(cityName)}`,
      text: [
        "No se pudo generar el video de AguaIncendio.",
        "",
        `Ciudad: ${clean(cityName)}`,
        `Hora: ${occurredAt}`,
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
