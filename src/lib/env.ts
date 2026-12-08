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
  UPLOAD_DIR: z.string().min(1),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;
/** İlk çağrıda doğrular (build sırasında değil, çalışma zamanında). */
export function env(): Env {
  cached ??= schema.parse(process.env);
  return cached;
}
