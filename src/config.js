export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === "production";
  const threshold = Number.parseInt(env.TRAFFIC_REPORT_THRESHOLD || "20", 10);
  const sessionHours = Number.parseInt(env.ADMIN_SESSION_HOURS || "8", 10);

  return {
    production,
    port: Number.parseInt(env.PORT || "3000", 10),
    publicOrigin: env.PUBLIC_ORIGIN || `http://localhost:${env.PORT || 3000}`,
    databaseUrl: env.DATABASE_URL || "",
    databaseSsl: env.DATABASE_SSL === "true" || (production && env.DATABASE_SSL !== "false"),
    adminPasswordHash: env.ADMIN_PASSWORD_HASH || "",
    sessionSecret: env.SESSION_SECRET || "",
    sessionHours: Number.isFinite(sessionHours) && sessionHours > 0 ? sessionHours : 8,
    trafficThreshold: Number.isFinite(threshold) && threshold > 0 ? threshold : 20,
    aguaincendio: {
      enabled: env.AGUAINCENDIO_ENABLED === "true",
      publicOrigin: env.AGUAINCENDIO_PUBLIC_ORIGIN || "https://aguaincendio.mx",
      siteOrigin: env.AGUAINCENDIO_SITE_ORIGIN === "off"
        ? ""
        : env.AGUAINCENDIO_SITE_ORIGIN || (production ? "https://termometro-politico-nuevo-leon.lovable.app" : ""),
      driveRootFolderId: env.AGUAINCENDIO_DRIVE_ROOT_FOLDER_ID || "1FZANqRL06drxCPE09V_yfYRsp93NEQ_T",
      driveApiKey: env.AGUAINCENDIO_DRIVE_API_KEY || "",
      geminiApiKey: env.AGUAINCENDIO_GEMINI_API_KEY || "",
      geminiModel: env.AGUAINCENDIO_GEMINI_MODEL || "gemini-omni-1.2-flash",
      sandApiKey: env.SAND_API_KEY || "",
      magiFallbackEnabled: env.MAGI2_FALLBACK_ENABLED === "true",
      magiBaseUrl: env.MAGI2_BASE_URL || "https://api.sand.ai",
      magiModel: env.MAGI2_MODEL || "magi-2",
      adminPasswordHash: env.AGUAINCENDIO_ADMIN_PASSWORD_HASH || "",
      sessionSecret: env.AGUAINCENDIO_SESSION_SECRET || "",
      syncSecret: env.AGUAINCENDIO_SYNC_SECRET || "",
      syncIntervalMinutes: Number.parseInt(env.AGUAINCENDIO_SYNC_INTERVAL_MINUTES || "5", 10),
      autoGenerateVideo: env.AGUAINCENDIO_AUTO_GENERATE_VIDEO !== "false",
      trafficThreshold: Number.parseInt(env.AGUAINCENDIO_TRAFFIC_THRESHOLD || "20", 10),
      maxVotesPerNetworkHour: Number.parseInt(env.AGUAINCENDIO_MAX_VOTES_PER_NETWORK_HOUR || "12", 10),
      antifraudSecret: env.AGUAINCENDIO_ANTIFRAUD_SECRET || "",
      alertEmailTo: env.AGUAINCENDIO_ALERT_EMAIL_TO || "",
      alertEmailFrom: env.AGUAINCENDIO_ALERT_EMAIL_FROM || "",
      smtpHost: env.AGUAINCENDIO_SMTP_HOST || "",
      smtpPort: Number.parseInt(env.AGUAINCENDIO_SMTP_PORT || "465", 10),
      smtpSecure: env.AGUAINCENDIO_SMTP_SECURE !== "false",
      smtpUser: env.AGUAINCENDIO_SMTP_USER || "",
      smtpPassword: env.AGUAINCENDIO_SMTP_PASSWORD || ""
    }
  };
}
