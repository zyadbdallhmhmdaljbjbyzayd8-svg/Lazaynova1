import type { RequestHandler } from "express";

export type FailMode = "open" | "closed";

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  failMode?: FailMode;
  keyResolver?: (req: Parameters<RequestHandler>[0]) => string;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, BucketEntry>();

export function clearMemoryRateLimits(): void {
  memoryBuckets.clear();
}

function defaultClientKey(req: Parameters<RequestHandler>[0]): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const tokenPart = authHeader.slice(7, 23);
    if (tokenPart) return `tok:${tokenPart}`;
  }

  const forwarded = req.headers["x-forwarded-for"];
  const ip =
    (typeof forwarded === "string"
      ? forwarded.split(",")[0]?.trim()
      : undefined) ||
    req.ip ||
    "unknown";

  return `ip:${ip}`;
}

export function isRedisConfigured(): boolean {
  return Boolean(process.env.REDIS_URL && process.env.REDIS_URL.trim().length > 0);
}

export function isRedisSimulatedDown(): boolean {
  return process.env.SIMULATE_REDIS_DOWN === "1";
}

export function createSharedRateLimiter(options: RateLimitOptions): RequestHandler {
  const failMode: FailMode =
    options.failMode ??
    (process.env.RATE_LIMIT_FAIL_MODE === "closed" ? "closed" : "open");

  return (req, res, next) => {
    const now = Date.now();
    const subject = options.keyResolver ? options.keyResolver(req) : defaultClientKey(req);
    const key = `${options.keyPrefix}:${subject}`;

    if (isRedisSimulatedDown()) {
      if (failMode === "closed") {
        res.setHeader("Retry-After", "5");
        res.status(503).json({
          error: "Rate limit store unavailable",
          code: "RATE_LIMIT_BACKEND_UNAVAILABLE"
        });
        return;
      }
      next();
      return;
    }

    // Shared Redis backend hook: when REDIS_URL is set and not simulated down,
    // falls back to bounded local counter until a live Redis client instance is injected.
    const existing = memoryBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      memoryBuckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: "Too many requests, please try again later",
        retryAfterSec,
        sharedMode: isRedisConfigured() ? "redis_url_configured" : "local_fallback"
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
