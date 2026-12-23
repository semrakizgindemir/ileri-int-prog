import { z } from "zod";
import { parseLocalTR } from "./datetime";

/**
 * Formdaki `datetime-local` değeri saat dilimi taşımaz; her zaman Türkiye saati olarak okunur
 * (sunucu UTC'de çalışsa da). Dilimli ISO metni ve Date olduğu gibi kabul edilir.
 */
export const localDate = z.preprocess(
  (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.trim()) ? (parseLocalTR(v) ?? v) : v),
  z.coerce.date("Tarih ve saat geçersiz."),
);
