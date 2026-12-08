import { Client } from "pg";

// Hız sınırı sayaçları yerel geliştirme veritabanında birikir; tekrarlanan e2e koşuları yanlış 429 görmesin diye sıfırlanır.
// (Hız sınırının kendisi entegrasyon testlerinde sınanır.) DATABASE_URL yoksa atlanır.
export default async function globalSetup() {
  if (!process.env.DATABASE_URL) return;
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  await c.query("delete from rate_limits");
  await c.end();
}
