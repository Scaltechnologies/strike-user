// Fixed-window, in-memory rate limiter keyed by client IP (and optionally
// another key such as a ticket id). Suitable for a single API instance; if
// the API is ever scaled horizontally, move this to a shared store.

import { HttpError } from "./validate.js";

export function createRateLimiter({ windowMs, max, name, key = (req) => req.ip }) {
  const hits = new Map();

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }, Math.min(windowMs, 60_000));
  timer.unref();

  return function rateLimit(req, res, next) {
    const k = `${name}:${key(req)}`;
    const now = Date.now();
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count += 1;
    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return next(new HttpError(429, "Too many requests. Please wait a little and try again."));
    }
    next();
  };
}
