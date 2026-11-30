import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

// Serverless aplinkoje kiekviena funkcijos instancija gali turėti savo Pool.
// Mažas limitas saugo bendrą DB prisijungimų kvotą nuo greito išnaudojimo.
export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 2,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    keepAlive: true,
  });

// Pool saugomas globalThis visose aplinkose, kad šiltos serverio instancijos
// pakartotinai naudotų tą patį prisijungimų telkinį.
globalForDb.__arenaNextJsPostgresqlPool = pool;

export const db = drizzle(pool);
