import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter.`).transform((v) => v || null);

/** "ali", "@ali", "github.com/ali", "https://github.com/ali/" → "ali". Geçersizse hata. */
const githubUsername = z.string().trim().max(200).transform((v, ctx) => {
  if (!v) return null;
  const m = v.replace(/^https?:\/\//i, "").replace(/^(www\.)?github\.com\//i, "").replace(/^@/, "").replace(/\/+$/, "");
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(m)) { ctx.addIssue({ code: "custom", message: "GitHub kullanıcı adı geçersiz." }); return z.NEVER; }
  return m;
});

const httpsUrl = z.string().trim().max(500).transform((v) => v || null).refine((v) => {
  if (v === null) return true;
  try { return new URL(v).protocol === "https:" && /^https:\/\/\S+$/.test(v); } catch { return false; }
}, "Portfolyo adresi https:// ile başlamalı.");

/** "3,45" ve "3.45" kabul; 0–4 arası, en çok 2 ondalık. Hesaplamada ondalık kayma olmasın diye metin olarak saklanır. */
const gpa = z.string().trim().transform((v, ctx) => {
  const n = v.replace(",", ".");
  if (!/^[0-4](\.\d{1,2})?$/.test(n) || Number(n) > 4) { ctx.addIssue({ code: "custom", message: "Genel not ortalaması 0,00–4,00 arasında olmalı." }); return z.NEVER; }
  return Number(n).toFixed(2);
});

export const applicationSchema = z.object({
  fullName: z.string().trim().min(2, "Ad soyad en az 2 karakter olmalı.").max(100, "Ad soyad en fazla 100 karakter olabilir."),
  studentNo: z.string().trim().regex(/^[0-9]{5,15}$/, "Öğrenci numarası yalnızca rakamlardan oluşmalı (5–15 hane)."),
  phone: z.string().trim().min(7, "Telefon gerekli.").max(20, "Telefon en fazla 20 karakter olabilir.").regex(/^[0-9+() -]+$/, "Telefon geçersiz karakter içeriyor."),
  facultyId: z.uuid("Fakülte seçin."),
  departmentId: z.uuid("Bölüm seçin."),
  grade: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number("Sınıf seçin.").int("Sınıf seçin.").min(0).max(6)), // boş seçim 0 (hazırlık) sayılmasın
  gpa,
  category: z.enum(["programmer", "designer"], "Kategori seçin."),
  transcriptFileId: z.uuid("Transkript yükleyin."),
  githubUsername,
  portfolioUrl: httpsUrl,
  experience: optionalText(2000),
  technologies: optionalText(500),
  motivation: optionalText(3000),
  /** Ek soruların yanıtları: soru kimliği → metin. Zorunluluk serviste, etkinliğin sorularına göre denetlenir. */
  answers: z.record(z.string(), z.string().trim().max(1000, "Yanıt en fazla 1000 karakter olabilir.")).default({}),
}).strict();

export const questionSchema = z.object({
  label: z.string().trim().min(2, "Soru en az 2 karakter olmalı.").max(200, "Soru en fazla 200 karakter olabilir."),
  required: z.boolean().default(false),
}).strict();

export type ApplicationInput = z.output<typeof applicationSchema>;

export const facultySchema = z.object({
  name: z.string().trim().min(2, "Fakülte adı en az 2 karakter olmalı.").max(120),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
}).strict();

export const departmentSchema = z.object({
  facultyId: z.uuid("Fakülte seçin."),
  name: z.string().trim().min(2, "Bölüm adı en az 2 karakter olmalı.").max(120),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
}).strict();
