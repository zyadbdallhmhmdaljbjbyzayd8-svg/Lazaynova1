// Shared rate limit interface - works with Map locally, Redis in production
// No breaking change: existing rateLimit.ts stays, this is additive
export interface RateLimitStore {
  incr(key: string, windowMs: number): Promise<{ count: number; resetMs: number }>;
}
export class MemoryRateLimitStore implements RateLimitStore {
  private map = new Map<string, { count: number; resetAt: number }>();
  async incr(key: string, windowMs: number) {
    const now = Date.now();
    const entry = this.map.get(key);
    if (!entry || entry.resetAt <= now) {
      const resetAt = now + windowMs;
      this.map.set(key, { count: 1, resetAt });
      return { count: 1, resetMs: windowMs };
    }
    entry.count++;
    return { count: entry.count, resetMs: entry.resetAt - now };
  }
}
// Production: set REDIS_URL and this will be replaced by ioredis impl
export function createRateLimitStore(): RateLimitStore {
  if (process.env.REDIS_URL) {
    // Placeholder - requires ioredis install in next batch after approval
    console.warn("[rateLimit] REDIS_URL set but ioredis not installed yet, using memory fallback");
  }
  return new MemoryRateLimitStore();
}
