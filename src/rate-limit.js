export function globalRateLimit({ capacity, windowMs }) {
  let used = 0;
  let startedAt = Date.now();

  return (_request, response, next) => {
    const now = Date.now();
    if (now - startedAt >= windowMs) {
      startedAt = now;
      used = 0;
    }
    used += 1;
    if (used > capacity) {
      response.set("Retry-After", String(Math.ceil((windowMs - (now - startedAt)) / 1000)));
      return response.status(429).json({ error: "Demasiadas solicitudes. Intenta de nuevo en un momento." });
    }
    next();
  };
}
