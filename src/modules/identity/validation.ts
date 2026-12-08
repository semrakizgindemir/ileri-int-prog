import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

// NIST SP 800-63B: uzunluk öncelikli (en az 10), karakter türü zorunluluğu yok, üst sınır DoS'a karşı.
export const passwordSchema = z
  .string()
  .min(10, "Parola en az 10 karakter olmalı.")
  .max(128, "Parola en fazla 128 karakter olabilir.");

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();

export const profileSchema = z
  .object({
    fullName: z.string().trim().min(2, "Ad soyad en az 2 karakter olmalı.").max(100),
    phone: z.string().trim().max(20).regex(/^[0-9+() -]*$/, "Telefon geçersiz karakter içeriyor.").optional(),
  })
  .strict();

export const roleSchema = z.enum(["organizer", "instructor", "assistant_instructor", "jury", "participant", "applicant"]);
