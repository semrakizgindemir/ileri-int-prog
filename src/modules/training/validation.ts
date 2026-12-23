import { z } from "zod";
import { localDate } from "@/lib/zod-date";
import { INSTRUCTOR_ROLES, MATERIAL_KINDS } from "./schema";

const httpsOpt = z
  .string()
  .trim()
  .max(500)
  .transform((v) => v || null)
  .refine((v) => {
    if (v === null) return true;
    try {
      return new URL(v).protocol === "https:" && /^https:\/\/\S+$/.test(v);
    } catch {
      return false;
    }
  }, "Bağlantı https:// ile başlamalı.");

export const sessionSchema = z
  .object({
    title: z.string().trim().min(2, "Başlık en az 2 karakter olmalı.").max(160),
    description: z.string().trim().max(3000).transform((v) => v || null).optional().default(null),
    location: z.string().trim().max(200).transform((v) => v || null).optional().default(null),
    startsAt: localDate,
    endsAt: localDate,
    plannedMinutes: z.coerce.number().int().min(1).max(1440).optional(),
  })
  .strict()
  .refine((v) => v.endsAt > v.startsAt, { message: "Bitiş saati başlangıçtan sonra olmalı." });

export const instructorAssignSchema = z.object({
  userId: z.uuid("Kullanıcı seçin."),
  role: z.enum(INSTRUCTOR_ROLES, "Geçerli bir eğitmen rolü seçin."),
}).strict();

export const materialSchema = z.object({
  title: z.string().trim().min(2, "Materyal başlığı en az 2 karakter olmalı.").max(160),
  kind: z.enum(MATERIAL_KINDS, "Materyal türü seçin."),
  url: httpsOpt.optional().default(null),
  body: z.string().trim().max(5000).transform((v) => v || null).optional().default(null),
}).strict().refine((v) => v.url !== null || v.body !== null, { message: "Bağlantı veya metin içeriği gerekli." });

export const questionSchema = z.object({
  question: z.string().trim().min(3, "Soru en az 3 karakter olmalı.").max(2000),
}).strict();

export const answerSchema = z.object({
  answer: z.string().trim().min(2, "Yanıt en az 2 karakter olmalı.").max(3000),
}).strict();

export const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).transform((v) => v || null).optional().default(null),
}).strict();
