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
    trafficThreshold: Number.isFinite(threshold) && threshold > 0 ? threshold : 20
  };
}
