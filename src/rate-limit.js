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

export function keyedRateLimit({ capacity, windowMs, key = (request) => request.ip || "unknown", maxKeys = 10_000, onLimited = null }) {
  const buckets = new Map();

  return async (request, response, next) => {
    const now = Date.now();
    const id = String(key(request) || "unknown").slice(0, 500);
    let bucket = buckets.get(id);
    if (!bucket || now - bucket.startedAt >= windowMs) {
      bucket = { startedAt: now, used: 0 };
      buckets.set(id, bucket);
    }
    bucket.used += 1;

    if (buckets.size > maxKeys) {
      for (const [bucketId, value] of buckets) {
        if (now - value.startedAt >= windowMs) buckets.delete(bucketId);
        if (buckets.size <= maxKeys) break;
      }
    }

    if (bucket.used > capacity) {
      if (onLimited) {
        try { await onLimited(request); } catch (error) { console.error("rate_limit_monitor_failed", error); }
      }
      response.set("Retry-After", String(Math.max(1, Math.ceil((windowMs - (now - bucket.startedAt)) / 1000))));
      return response.status(429).json({ error: "Demasiadas solicitudes desde esta red. Intenta de nuevo en un momento.", code: "rate_limited" });
    }
    next();
  };
}
