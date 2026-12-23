import { z } from "zod";

// Yapılandırılabilir değerlerin TEK kaynağı (gereksinim 20). Yeni ayar = buraya bir satır; kod sabit değer tutmaz.
// Diğer modüller değeri `getSetting(eventId, key)` ile okur. Faz 3+ kendi anahtarlarını (ücret, kriter ağırlığı…) ekler.
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const REQUIRE_OPTS = [["0", "İsteğe bağlı"], ["1", "Zorunlu"]] as const;
const YES_NO_OPTS = [["0", "Kapalı"], ["1", "Açık"]] as const;
const EXTENDED_OPTS = [["exclude", "Otomatik ele (varsayılan)"], ["penalty", "Puan düşür"], ["flag", "Yalnızca uyar"]] as const;
const PROMOTION_OPTS = [["same_class_first", "Aynı sınıftan öncelikli"], ["score_only", "Yalnızca puan sırası"]] as const;

export type SettingDef = {
  group: string;
  label: string;
  schema: z.ZodType<number | string>;
  default: number | string;
  options?: ReadonlyArray<readonly [string, string]>;
};

export const SETTINGS = {
  "quota.programmer": { group: "Kontenjan", label: "Programcı kontenjanı", schema: int(0, 10000), default: 40 },
  "quota.designer": { group: "Kontenjan", label: "Tasarımcı kontenjanı", schema: int(0, 10000), default: 20 },
  "selection.min_score": { group: "Seçim", label: "Asgari değerlendirme puanı (0–100)", schema: int(0, 100), default: 50 },
  "selection.priority_grade_2_3_bonus": { group: "Seçim", label: "2. ve 3. sınıf öncelik bonusu (0–30)", schema: int(0, 30), default: 5 },
  "selection.priority_prev_rejected_bonus": { group: "Seçim", label: "Önceki etkinlik reddi öncelik bonusu (0–30)", schema: int(0, 30), default: 10 },
  "selection.github_weight": { group: "Seçim", label: "GitHub profil puanı ağırlığı (0 = yalnız bilgi)", schema: int(0, 100), default: 0 },
  "selection.class_balance_alpha": { group: "Seçim", label: "Sınıf dengesi karışım oranı α (0=eşit, 50=karma, 100=orantılı)", schema: int(0, 100), default: 50 },
  "selection.waitlist_percent": { group: "Seçim", label: "Yedek liste oranı (%, kontenjana göre)", schema: int(0, 200), default: 50 },
  "selection.extended_rule": { group: "Seçim", label: "Uzatmalı öğrenci kuralı (5.–6. yıl)", schema: z.enum(["exclude", "penalty", "flag"]), default: "exclude", options: EXTENDED_OPTS },
  "selection.extended_penalty": { group: "Seçim", label: "Uzatmalı öğrenci puan kesintisi (0–100)", schema: int(0, 100), default: 20 },
  "admissions.confirm_hours": { group: "Kabul", label: "Katılım onay süresi (saat)", schema: int(1, 720), default: 120 },
  "admissions.promotion_mode": { group: "Kabul", label: "Yedekten yükseltme sırası", schema: z.enum(["same_class_first", "score_only"]), default: "same_class_first", options: PROMOTION_OPTS },
  "upload.transcript_max_mb": { group: "Başvuru", label: "Transkript en büyük boyut (MB, en fazla 10)", schema: int(1, 10), default: 10 },
  "upload.game_max_mb": { group: "Teslim", label: "Oyun paketi en büyük boyut (MB, en fazla 100)", schema: int(1, 100), default: 50 },
  "upload.media_max_mb": { group: "Medya", label: "Medya en büyük boyut (MB, en fazla 10)", schema: int(1, 10), default: 5 },
  "application.require_github": { group: "Başvuru alanları", label: "GitHub kullanıcı adı", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_portfolio": { group: "Başvuru alanları", label: "Portfolyo adresi", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_experience": { group: "Başvuru alanları", label: "Önceki deneyim", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_technologies": { group: "Başvuru alanları", label: "Teknoloji ve araçlar", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.require_motivation": { group: "Başvuru alanları", label: "Katılım motivasyonu", schema: int(0, 1), default: 0, options: REQUIRE_OPTS },
  "application.retention_days": { group: "Başvuru", label: "Transkript saklama süresi (gün, arşiv/bitiş sonrası)", schema: int(7, 365), default: 90 },
  "attendance.min_rate": { group: "Yoklama", label: "Asgari devam oranı (%)", schema: int(0, 100), default: 70 },
  "attendance.qr_ttl_seconds": { group: "Yoklama", label: "QR yoklama geçerlilik süresi (sn)", schema: int(15, 900), default: 120 },
  "attendance.late_minutes": { group: "Yoklama", label: "Geç kalma eşiği (dk)", schema: int(0, 120), default: 10 },
  "payroll.default_hourly_rate": { group: "Ücret", label: "Varsayılan eğitmen saatlik ücreti (TL)", schema: int(0, 50000), default: 500 },
  "payroll.assistant_hourly_rate": { group: "Ücret", label: "Varsayılan yardımcı eğitmen saatlik ücreti (TL)", schema: int(0, 50000), default: 300 },
  "creative.concept_count": { group: "Yaratıcı girdiler", label: "Kavram sayısı (0 = sorulmaz)", schema: int(0, 5), default: 2 },
  "creative.color_count": { group: "Yaratıcı girdiler", label: "Renk sayısı (0 = sorulmaz)", schema: int(0, 5), default: 2 },
  "creative.sentence": { group: "Yaratıcı girdiler", label: "İlham cümlesi istensin", schema: int(0, 1), default: 1, options: YES_NO_OPTS },
  "teams.size": { group: "Takımlar", label: "Hedef takım büyüklüğü", schema: int(2, 12), default: 5 },
  "teams.min_designers": { group: "Takımlar", label: "Takım başı en az tasarımcı", schema: int(0, 6), default: 1 },
  "teams.min_programmers": { group: "Takımlar", label: "Takım başı en az programcı", schema: int(0, 10), default: 1 },
  "reminder.enabled": { group: "Hatırlatmalar", label: "Otomatik hatırlatmalar", schema: int(0, 1), default: 1, options: YES_NO_OPTS },
  "reminder.hours_before": { group: "Hatırlatmalar", label: "Son tarihten kaç saat önce hatırlatılsın", schema: int(1, 168), default: 24 },
  "certificate.require_submission": { group: "Sertifika", label: "Katılımcı sertifikası için oyun teslimi zorunlu", schema: int(0, 1), default: 0, options: YES_NO_OPTS },
} as const satisfies Record<string, SettingDef>;

export type SettingKey = keyof typeof SETTINGS;
export type SettingValue<K extends SettingKey> = z.output<(typeof SETTINGS)[K]["schema"]>;
export const isSettingKey = (k: string): k is SettingKey => Object.prototype.hasOwnProperty.call(SETTINGS, k);
