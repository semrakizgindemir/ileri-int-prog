import { Client } from "pg";

// Hız sınırı sayaçları yerel geliştirme veritabanında birikir; tekrarlanan e2e koşuları yanlış 429 görmesin diye sıfırlanır.
// (Hız sınırının kendisi entegrasyon testlerinde sınanır.) DATABASE_URL yoksa .env'den okunur.
export default async function globalSetup() {
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // .env yoksa veya CI ortamındaysa geç
    }
  }
  if (!process.env.DATABASE_URL) return;
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  await c.query("delete from rate_limits");
  // Başvuru akışı testi her koşuda sıfırdan başlasın (UNIQUE kuralı ikinci koşuyu engellemesin).
  await c.query("delete from applications where user_id in (select id from users where email = 'aday@demo.example')");
  // E2E'nin açtığı etkinlikler (slug e2e-jam-*) ana sayfadaki "güncel etkinlik"i bozmasın: denetim günlüğü
  // değiştirilemez olduğundan silinmez, arşive alınır.
  await c.query("update events set status = 'archived' where slug like 'e2e-jam-%' and status <> 'archived'");
  await c.end();
}
