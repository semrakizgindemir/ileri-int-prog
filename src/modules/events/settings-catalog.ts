import { z } from "zod";

// Yapılandırılabilir değerlerin TEK kaynağı (gereksinim 20). Yeni ayar = buraya bir satır; kod sabit değer tutmaz.
// Diğer modüller değeri `getSetting(eventId, key)` ile okur. Faz 3+ kendi anahtarlarını (ücret, kriter ağırlığı…) ekler.
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const REQUIRE_OPTS = [["0", "İsteğe bağlı"], ["1", "Zorunlu"]] as const;

export type SettingDef = {
  group: string;
  label: string;
  schema: z.ZodType<number>;
  default: number;
  options?: ReadonlyArray<readonly [string, string]>;
};

export const SETTINGS = {
  "quota.programmer": { group: "Kontenjan", label: "Programcı kontenjanı", schema: int(0, 10000), default: 40 },
  "quota.designer": { group: "Kontenjan", label: "Tasarımcı kontenjanı", schema: int(0, 10000), default: 20 },
  "selection.min_score": { group: "Seçim", label: "Asgari değerlendirme puanı (0–100)", schema: int(0, 100), default: 50 },
  "selection.priority_grade_2_3_bonus": { group: "Seçim", label: "2. ve 3. sınıf öncelik bonusu (0–30)", schema: int(0, 30), default: 5 },
  "selection.priority_prev_rejected_bonus": { group: "Seçim", label: "Önceki etkinlik reddi öncelik bonusu (0–30)", schema: int(0, 30), default: 10 },
  "selection.github_weight": { group: "Seçim", label: "GitHub profil puanı ağırlığı (0 = yalnız bilgi)", schema: int(0, 100), default: 0 },
  "admissions.confirm_hours": { group: "Kabul", label: "Katılım onay süresi (saat)", schema: int(1, 720), default: 72 },
  "upload.transcript_max_mb": { group: "Başvuru", label: "Transkript en büyük boyut (MB, en fazla 10)", schema: int(1, 10), default: 10 },
  "application.require_github": { group: "Başvuru alanları", label: "GitHub kullanıcı adı", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_portfolio": { group: "Başvuru alanları", label: "Portfolyo adresi", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_experience": { group: "Başvuru alanları", label: "Önceki deneyim", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_technologies": { group: "Başvuru alanları", label: "Teknoloji ve araçlar", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_motivation": { group: "Başvuru alanları", label: "Katılım motivasyonu", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "attendance.min_rate": { group: "Yoklama", label: "Asgari devam oranı (%)", schema: int(0, 100), default: 70 },
} as const satisfies Record<string, SettingDef>;

export type SettingKey = keyof typeof SETTINGS;
export const isSettingKey = (k: string): k is SettingKey => Object.prototype.hasOwnProperty.call(SETTINGS, k);
