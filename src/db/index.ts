import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;

// Reuse one pool across hot reloads in dev. Created on first query, so `next build` and
// imports work without a database.
const globalForDb = globalThis as unknown as { db?: DB };

function getDb(): DB {
  if (globalForDb.db) return globalForDb.db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  globalForDb.db = drizzle(postgres(url, { max: 10 }), { schema });
  return globalForDb.db;
}

export const db = new Proxy({} as DB, {
  get: (_target, prop) => Reflect.get(getDb(), prop),
});
export { schema };
