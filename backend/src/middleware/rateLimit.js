// Tiny in-memory limiter for public endpoints (per IP, per minute).
export function rateLimit({ max = 60, windowMs = 60_000 } = {}) {
  const hits = new Map();
  setInterval(() => hits.clear(), windowMs).unref();
  return (req, res, next) => {
    const count = (hits.get(req.ip) || 0) + 1;
    hits.set(req.ip, count);
    if (count > max) {
      return res.status(429).json({ success: false, message: "Too many requests. Please slow down." });
    }
    next();
  };
}
