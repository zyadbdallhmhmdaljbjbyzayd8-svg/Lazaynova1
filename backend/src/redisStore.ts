import { Redis } from "ioredis";
import { MemoryRateLimitStore } from "./rateLimitRedis.js";

let client: Redis | null = null;

export function getRedis(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!client) {
    client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2, enableReadyCheck: true });
    client.on("error", (e: Error) => console.warn("[redis] error", e.message));
  }
  return client;
}

export async function checkRedisReady(): Promise<boolean> {
  const r = getRedis();
  if (!r) return false;
  try { await r.ping(); return true; } catch { return false; }
}

export function getRateLimitStore() {
  if (process.env.REDIS_URL) {
    const redis = getRedis()!;
    return {
      async incr(key: string, windowMs: number) {
        const count = await redis.incr(key);
        if (count === 1) await redis.pexpire(key, windowMs);
        const ttl = await redis.pttl(key);
        return { count, resetMs: ttl > 0 ? ttl : windowMs };
      }
    };
  }
  return new MemoryRateLimitStore();
}
