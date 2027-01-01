import { sql } from "drizzle-orm";
import { beforeEach } from "vitest";

// Uygulama kodu db()/env() üzerinden test veritabanına bağlanır.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL!;
process.env.AUTH_SECRET ??= "test-only-secret-test-only-secret-1234";
process.env.APP_URL ??= "http://localhost:3000";
process.env.GAME_ORIGIN ??= "http://localhost:3001";
process.env.SMTP_HOST ??= "localhost";
process.env.SMTP_PORT ??= "1025";
process.env.SMTP_FROM ??= "test@example.test";
delete process.env.DEMO_LOGIN; // kabukta açık kalmış olabilir; açan test kendisi açar
process.env.ALLOWED_EMAIL_DOMAIN = "example.edu.tr"; // testler yalnızca sentetik alan adı kullanır (gerçek BAÜN adreslerine asla)
process.env.UPLOAD_DIR ??= "./storage-test";

let cachedTableNames: string | null = null;

// Her testten önce tüm tablolar boşaltılır: testler birbirine bağımlı değildir.
beforeEach(async () => {
  const { db } = await import("@/lib/db");
  if (!cachedTableNames) {
    const rows = await db().execute(sql`select tablename from pg_tables where schemaname = 'public'`);
    cachedTableNames = rows.rows.map((r) => `"${(r as { tablename: string }).tablename}"`).join(", ");
  }
  if (cachedTableNames) await db().execute(sql.raw(`TRUNCATE ${cachedTableNames} RESTART IDENTITY CASCADE`));
}, 30_000);
