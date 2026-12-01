/**
 * LAZAYNOVA — bounded in-process rate limiter (token bucket).
 *
 * Stateless deployments get correct-enough protection per instance; the
 * authoritative quota is additionally persisted per user/day in lz_usage_daily.
 */
interface Bucket {
  tokens: number;
  updatedAt: number;
}

const buckets = new Map<string, Bucket>();
const SWEEP_INTERVAL_MS = 60_000;
let lastSweep = Date.now();

export interface RateLimitRule {
  capacity: number;
  refillPerSecond: number;
}

export const RULES: Record<string, RateLimitRule> = {
  auth: { capacity: 8, refillPerSecond: 0.05 },
  dispatch: { capacity: 60, refillPerSecond: 2 },
  train: { capacity: 6, refillPerSecond: 0.02 },
  index: { capacity: 10, refillPerSecond: 0.2 },
  read: { capacity: 240, refillPerSecond: 20 },
};

function sweep(now: number) {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (now - bucket.updatedAt > 10 * 60_000) buckets.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSeconds: number;
}

export function consume(key: string, rule: RateLimitRule = RULES.read, cost = 1): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const bucket = buckets.get(key) ?? { tokens: rule.capacity, updatedAt: now };
  const elapsed = Math.max(0, (now - bucket.updatedAt) / 1000);
  bucket.tokens = Math.min(rule.capacity, bucket.tokens + elapsed * rule.refillPerSecond);
  bucket.updatedAt = now;

  if (bucket.tokens >= cost) {
    bucket.tokens -= cost;
    buckets.set(key, bucket);
    return { allowed: true, remaining: Math.floor(bucket.tokens), limit: rule.capacity, retryAfterSeconds: 0 };
  }
  buckets.set(key, bucket);
  const deficit = cost - bucket.tokens;
  return {
    allowed: false,
    remaining: 0,
    limit: rule.capacity,
    retryAfterSeconds: Math.ceil(deficit / Math.max(rule.refillPerSecond, 1e-6)),
  };
}

export function limiterFor(scope: keyof typeof RULES) {
  const rule = RULES[scope];
  return (identity: string) => consume(`${scope}:${identity}`, rule);
}
