import { z } from "zod";
import { DECISION_VALUES } from "./schema";

export const criterionSchema = z.object({
  name: z.string().trim().min(2, "Kriter adı en az 2 karakter olmalı.").max(100),
  weight: z.coerce.number().int("Ağırlık tam sayı olmalı.").min(1, "Ağırlık en az 1 olmalı.").max(100, "Ağırlık en fazla 100 olabilir."),
  maxScore: z.coerce.number().int().min(1).max(100).default(100),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
}).strict();

export const evaluationSchema = z.object({
  scores: z.record(z.uuid(), z.coerce.number().min(0, "Puan 0'dan küçük olamaz.")),
  privateNote: z.string().trim().max(2000, "Özel not en fazla 2000 karakter olabilir.").transform((v) => v || null),
}).strict();

export const studentStatusSchema = z.object({
  studentStatus: z.enum(["pending", "verified", "rejected"], "Geçerli bir durum seçin."),
}).strict();

export const manualDecisionSchema = z.object({
  decision: z.enum(DECISION_VALUES, "Geçerli bir karar seçin."),
  reason: z.string().trim().min(5, "Manuel seçim için en az 5 karakterlik gerekçe zorunludur.").max(1000),
  rankOrder: z.coerce.number().int().min(1).max(10000).optional(),
}).strict();
