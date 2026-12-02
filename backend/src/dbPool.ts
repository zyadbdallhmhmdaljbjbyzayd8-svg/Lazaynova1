import { Pool } from "pg";

// حساب الاتصالات: لا ترفع عشوائيا
// Formula: total = replicas * pool_per_replica + admin + workers
// For 1 replica dev: 10, prod 3 replicas: 10*3=30 + 5 admin = 35 max
const REPLICAS = Number(process.env.REPLICAS || 1);
const POOL_PER_REPLICA = Number(process.env.PG_POOL_PER_REPLICA || 10);
const MAX = REPLICAS * POOL_PER_REPLICA + 5;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: MAX,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  allowExitOnIdle: true,
});

export function getPoolStats() {
  return { max: MAX, replicas: REPLICAS, perReplica: POOL_PER_REPLICA, totalAllowed: MAX };
}
export async function checkDbReady(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try { const c = await pool.connect(); c.release(); return true; } catch { return false; }
}
