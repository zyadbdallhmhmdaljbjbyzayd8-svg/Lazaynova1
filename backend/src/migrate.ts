import dotenv from "dotenv";
import { Pool } from "pg";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

dotenv.config();

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not configured.");
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: process.env.PGSSL === "true"
    ? { rejectUnauthorized: true }
    : undefined
});

const MIGRATION_FILES = [
  "001_auth.sql",
  "002_user_data.sql",
  "003_hardening_indexes.sql"
];

try {
  for (const file of MIGRATION_FILES) {
    const sql = await readFile(
      join(process.cwd(), "migrations", file),
      "utf8"
    );
    await pool.query(sql);
    console.log(`Database migration ${file} completed.`);
  }
} catch (error) {
  console.error("Database migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
