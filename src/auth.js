import crypto from "node:crypto";

const COOKIE_NAME = "ally_admin_session";

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

function sign(value, secret) {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [scheme, salt, expected] = String(storedHash).split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString("hex");
  return safeEqual(actual, expected);
}

export function createSessionToken(secret, hours) {
  const payload = b64url(JSON.stringify({
    exp: Date.now() + hours * 60 * 60 * 1000,
    nonce: crypto.randomBytes(16).toString("hex")
  }));
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token, secret) {
  if (!token || !secret) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(sign(payload, secret), signature)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number.isFinite(parsed.exp) && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function readCookie(request, name = COOKIE_NAME) {
  const header = request.headers.cookie || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function sessionCookie(token, config) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/api/admin",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${config.sessionHours * 60 * 60}`
  ];
  if (config.production) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(config) {
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/api/admin",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0"
  ];
  if (config.production) parts.push("Secure");
  return parts.join("; ");
}

export function requireAdmin(config) {
  return (request, response, next) => {
    if (!verifySessionToken(readCookie(request), config.sessionSecret)) {
      return response.status(401).json({ error: "Autenticación administrativa requerida." });
    }
    next();
  };
}

export function hasTrustedOrigin(request, config) {
  const origin = request.get("origin");
  return !origin || origin === config.publicOrigin;
}
