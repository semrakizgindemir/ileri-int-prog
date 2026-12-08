import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "./env";

// Geliştirmede hot-reload bağlantıları çoğaltmasın diye havuz globalde tutulur.
const g = globalThis as unknown as { __pool?: Pool };

export function db() {
  g.__pool ??= new Pool({ connectionString: env().DATABASE_URL, max: 10 });
  return drizzle(g.__pool);
}
