import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

/**
 * Use Supabase Shared Transaction Pooler (port 6543) for the runtime URL.
 * Keep a small reusable pool per running Next.js server instance.
 */
const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
  });

globalForDb.__arenaNextJsPostgresqlPool = pool;

pool.on("error", (error) => {
  console.error("[database] Unexpected idle client error:", error);
});

export const db = drizzle(pool);
