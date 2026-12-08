import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";

// CREATE DATABASE hedef veritabanından çalıştırılamaz; varsayılan "postgres" veritabanına bağlanılır.
async function createDatabaseIfMissing(url: string) {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  target.pathname = "/postgres";
  const client = new Client({ connectionString: target.toString() });
  await client.connect();
  try {
    const found = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (!found.rowCount) await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
  } finally {
    await client.end();
  }
}

// Test veritabanını güncel migrasyonlara getirir. Geliştirme veritabanına ASLA dokunmaz.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL tanımlı değil (.env.example'a bakın). Entegrasyon testleri sessizce atlanmaz.");
  // Testler tüm tabloları boşaltır: geliştirme veritabanıyla aynı adres kabul edilmez.
  if (url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL, DATABASE_URL ile aynı olamaz.");
  await createDatabaseIfMissing(url);
  const pool = new Pool({ connectionString: url });
  await migrate(drizzle(pool), { migrationsFolder: "db/migrations" });
  await pool.end();
}
