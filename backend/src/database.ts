import pg from "pg";

const { Pool } = pg;
let pool: pg.Pool | null = null;

function resolvePoolMax(): number {
  const raw = Number.parseInt(process.env.PG_POOL_MAX || "10", 10);
  if (!Number.isFinite(raw) || raw < 1) return 10;
  return Math.min(raw, 100);
}

export function getPool(): pg.Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  if (!pool) {
    pool = new Pool({
      connectionString,
      max: resolvePoolMax(),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      ssl: process.env.PGSSL === "true"
        ? { rejectUnauthorized: true }
        : undefined
    });
  }

  return pool;
}
