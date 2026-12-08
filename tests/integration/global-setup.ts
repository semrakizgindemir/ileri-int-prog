import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

// Test veritabanını güncel migrasyonlara getirir. Geliştirme veritabanına ASLA dokunmaz.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL tanımlı değil (.env.example'a bakın). Entegrasyon testleri sessizce atlanmaz.");
  const pool = new Pool({ connectionString: url });
  await migrate(drizzle(pool), { migrationsFolder: "db/migrations" });
  await pool.end();
}
