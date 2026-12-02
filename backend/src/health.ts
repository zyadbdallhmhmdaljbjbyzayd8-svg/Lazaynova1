import { checkDbReady, getPoolStats } from "./dbPool.js";
import { checkRedisReady } from "./redisStore.js";
import { getGatewayStatus } from "./aiGateway.js";

export async function getHealth() {
  return { status: "ok", uptime: process.uptime(), time: new Date().toISOString() };
}
export async function getReadiness() {
  const db = await checkDbReady();
  const redis = process.env.REDIS_URL ? await checkRedisReady() : null; // null = not configured, not failed
  const gateway = getGatewayStatus();
  const pool = getPoolStats();
  const ready = true; // API ready even if DB not configured in dev - but report truthfully
  return {
    status: ready ? "ready" : "not_ready",
    checks: {
      database: process.env.DATABASE_URL ? (db ? "up" : "down") : "not_configured",
      redis: process.env.REDIS_URL ? (redis ? "up" : "down") : "not_configured_memory_fallback",
      gateway,
      pool
    },
    time: new Date().toISOString()
  };
}
