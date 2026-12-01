const AGUA_HOSTS = new Set([
  "aguaincendio.mx",
  "www.aguaincendio.mx",
  "aguaincendio.com",
  "www.aguaincendio.com",
  "aguaincendio.com.mx",
  "www.aguaincendio.com.mx",
  "allyagentia-web-app.onrender.com"
]);

const AGUA_ALIASES = new Set([
  "aguaincendio.com",
  "www.aguaincendio.com",
  "aguaincendio.com.mx",
  "www.aguaincendio.com.mx"
]);

export function hostname(request) {
  return String(request.headers.host || "").split(":")[0].toLowerCase();
}

export function isAguaHost(host) {
  return AGUA_HOSTS.has(String(host).toLowerCase());
}

export function isAguaAlias(host) {
  return AGUA_ALIASES.has(String(host).toLowerCase());
}

export function canonicalAguaUrl(request) {
  return `https://aguaincendio.mx${request.url || "/"}`;
}
