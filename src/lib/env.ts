import { z } from "zod";

// Ortam değişkenleri tek yerde doğrulanır; eksik/hatalı değerle uygulama başlamaz. Sırlar istemciye gitmez.
const schema = z.object({
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET en az 32 karakter olmalı"),
  APP_URL: z.string().url(),
  GAME_ORIGIN: z.string().url(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_FROM: z.string().min(1),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  ALLOWED_EMAIL_DOMAIN: z.string().min(1),
  // Yüklenen dosyaların yeri: klasör (disk) ya da veritabanı (db). Vercel'de disk kalıcı olmadığından varsayılan db'dir.
  STORAGE_DRIVER: z.enum(["disk", "db"]).default(process.env.VERCEL ? "db" : "disk"),
  UPLOAD_DIR: z.string().min(1).default("./storage"),
  // Kullanıcı başına toplam dosya kotası (MB)
  UPLOAD_USER_QUOTA_MB: z.coerce.number().int().positive().default(50),
  // GitHub API isteğe bağlı erişim anahtarı (hız sınırı artışı; repoya girmez)
  GITHUB_TOKEN: z.string().optional(),
  // "1": /gez sayfası ve örnek hesaplara parolasız giriş açılır. Yalnızca sentetik veriyle çalışan gösterim kurulumu içindir.
  DEMO_LOGIN: z.enum(["", "0", "1"]).default("0").transform((v) => v === "1"),
}).refine((e) => !e.DEMO_LOGIN || e.ALLOWED_EMAIL_DOMAIN.split(",").some((d) => d.trim() === "demo.example"), {
  // Gerçek kurulumda demo.example listeden çıkarılır; orada açık unutulan DEMO_LOGIN ile uygulama hiç başlamaz.
  path: ["DEMO_LOGIN"], message: "DEMO_LOGIN yalnızca ALLOWED_EMAIL_DOMAIN içinde demo.example varken açılabilir",
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;
/** Yalnızca testler: ortam değişkeni değişince yeniden okutur. */
export const __resetEnvForTests = () => { cached = undefined; };

/** İlk çağrıda doğrular (build sırasında değil, çalışma zamanında). */
export function env(): Env {
  cached ??= schema.parse(process.env);
  return cached;
}
