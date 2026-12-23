import { z } from "zod";
import { parseLocalTR } from "@/lib/datetime";
import { FONTS, LAYOUTS, PALETTES, SHOWCASE_KINDS, STAGE_KINDS } from "./schema";

const optionalText = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter.`).transform((v) => v || null);
const dateField = z.string().transform((v, ctx) => {
  const d = parseLocalTR(v);
  if (d === undefined) { ctx.addIssue({ code: "custom", message: "Tarih geçersiz." }); return z.NEVER; }
  return d;
});

export const slugSchema = z.string().trim().min(3, "Adres en az 3 karakter.").max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Adres yalnızca küçük harf, rakam ve tire içerebilir (örn. game-jam-2028).");

export const createEventSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(3, "Ad en az 3 karakter.").max(100),
  year: z.coerce.number().int().min(2000).max(2100),
  copyFromId: z.union([z.uuid(), z.literal("")]).optional(),
}).strict();

export const eventInfoSchema = z.object({
  name: z.string().trim().min(3, "Ad en az 3 karakter.").max(100),
  year: z.coerce.number().int().min(2000, "Yıl geçersiz.").max(2100, "Yıl geçersiz."),
  status: z.enum(["draft", "published", "archived"]),
  kind: optionalText(100),
  tagline: optionalText(200),
  description: optionalText(5000),
  rules: optionalText(10000),
  location: optionalText(200).optional().default(null),
  contact: optionalText(200).optional().default(null),
  applicationDeadline: dateField,
  startsAt: dateField,
  endsAt: dateField,
}).strict().superRefine((v, ctx) => {
  if (v.startsAt && v.endsAt && v.endsAt < v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Bitiş, başlangıçtan önce olamaz." });
  if (v.applicationDeadline && v.startsAt && v.applicationDeadline > v.startsAt) ctx.addIssue({ code: "custom", path: ["applicationDeadline"], message: "Son başvuru, etkinlik başlangıcından sonra olamaz." });
  if (v.status !== "draft" && (!v.startsAt || !v.applicationDeadline)) ctx.addIssue({ code: "custom", path: ["status"], message: "Yayınlamak için başlangıç ve son başvuru tarihi gerekli." });
});

const httpsUrl = z.string().trim().max(500).transform((v) => v || null).refine((v) => {
  if (v === null) return true;
  try { return new URL(v).protocol === "https:" && /^https:\/\/\S+$/.test(v); } catch { return false; }
}, "Yalnızca https:// ile başlayan adres girilebilir.");

export const themeSchema = z.object({
  palette: z.enum(PALETTES),
  font: z.enum(FONTS),
  homeLayout: z.enum(LAYOUTS),
  heroTitle: optionalText(80),
  logoUrl: httpsUrl,
  coverUrl: httpsUrl,
  backgroundUrl: httpsUrl,
}).strict();

const stageRow = z.object({
  kind: z.enum(STAGE_KINDS),
  startsAt: dateField,
  endsAt: dateField,
  isVisible: z.boolean(),
}).strict().superRefine((v, ctx) => {
  if (v.startsAt && v.endsAt && v.endsAt < v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Aşama bitişi, başlangıçtan önce olamaz." });
});
export const stagesSchema = z.array(stageRow).max(STAGE_KINDS.length).superRefine((rows, ctx) => {
  if (new Set(rows.map((r) => r.kind)).size !== rows.length) ctx.addIssue({ code: "custom", message: "Aynı aşama birden fazla kez gönderildi." });
});

const showcaseBase = z.object({
  kind: z.enum(SHOWCASE_KINDS),
  title: z.string().trim().min(1, "Başlık gerekli.").max(200, "Başlık en fazla 200 karakter."),
  body: optionalText(3000),
  url: httpsUrl,
  imageUrl: httpsUrl,
  sortOrder: z.coerce.number().int("Sıra tam sayı olmalı.").min(0).max(1000),
  isVisible: z.boolean(),
}).strict();
export const showcaseSchema = showcaseBase;
/** Tür sonradan değiştirilemez (kayıt başka bölüme taşınmaz). */
export const showcaseUpdateSchema = showcaseBase.omit({ kind: true });
