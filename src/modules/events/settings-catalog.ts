import { z } from "zod";

// Yapılandırılabilir değerlerin TEK kaynağı (gereksinim 20). Yeni ayar = buraya bir satır; kod sabit değer tutmaz.
// Diğer modüller değeri `getSetting(eventId, key)` ile okur. Faz 3+ kendi anahtarlarını (ücret, kriter ağırlığı…) ekler.
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

export const SETTINGS = {
  "quota.programmer": { group: "Kontenjan", label: "Programcı kontenjanı", schema: int(0, 10000), default: 40 },
  "quota.designer": { group: "Kontenjan", label: "Tasarımcı kontenjanı", schema: int(0, 10000), default: 20 },
  "selection.min_score": { group: "Seçim", label: "Asgari değerlendirme puanı (0–100)", schema: int(0, 100), default: 50 },
  "upload.transcript_max_mb": { group: "Başvuru", label: "Transkript en büyük boyut (MB, en fazla 10)", schema: int(1, 10), default: 10 },
  "attendance.min_rate": { group: "Yoklama", label: "Asgari devam oranı (%)", schema: int(0, 100), default: 70 },
} as const satisfies Record<string, { group: string; label: string; schema: z.ZodType<number>; default: number }>;

export type SettingKey = keyof typeof SETTINGS;
export const isSettingKey = (k: string): k is SettingKey => Object.prototype.hasOwnProperty.call(SETTINGS, k);
