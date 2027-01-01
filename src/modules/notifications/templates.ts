import { eq } from "drizzle-orm";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { getUserForMail, issueToken } from "../identity/service";
import { emailTemplates } from "./schema";

export type Rendered = { subject: string; text: string } | null;
type Vars = Record<string, string>;

/**
 * E-posta şablonları (PDF 14). Varsayılan metin burada; sistem yöneticisi panelden konu/gövdeyi değiştirebilir.
 * `{{ad}}` gibi yer tutucular gönderim anında doldurulur. `required` olanlar metinden çıkarılamaz
 * (bağlantısı olmayan bir aktivasyon e-postası kimseyi etkinleştiremez).
 */
export type TemplateDef = {
  label: string;
  vars: string[];
  required: string[];
  subject: string;
  body: string;
  /** Yer tutucu değerleri; null = alıcı yok/pasif, gönderilmez. */
  resolve: (payload: Record<string, unknown>, clock: Clock) => Promise<Vars | null>;
};

const s = (v: unknown, max: number) => String(v ?? "").slice(0, max);
const userName = async (id: unknown) => (await getUserForMail(String(id ?? "")))?.fullName ?? null;
const applyUrl = (slug: unknown) => `${env().APP_URL}/etkinlik/${encodeURIComponent(String(slug ?? ""))}/basvuru`;

/**
 * Jetonlu e-postalarda ham jeton kuyruğa/DB'ye yazılmaz: gönderim anında üretilir.
 * Böylece her yeniden deneme yeni bir bağlantı üretir (öncekini geçersiz kılar) ve sızan bir outbox tablosu işe yaramaz.
 */
const tokenTemplate = (purpose: "activation" | "password_reset", path: string, label: string, intro: string, ttl: string): TemplateDef => ({
  label,
  vars: ["ad", "baglanti"],
  required: ["baglanti"],
  subject: label,
  body: `Merhaba {{ad}},\n\n${intro}\n\n{{baglanti}}\n\nBu bağlantı ${ttl} geçerlidir ve yalnızca bir kez kullanılabilir. Bu işlemi sen başlatmadıysan bu e-postayı yok sayabilirsin.\n\nBAÜN Game Jam`,
  resolve: async (payload, clock) => {
    const user = await getUserForMail(String(payload.userId ?? ""));
    if (!user) return null;
    return { ad: user.fullName, baglanti: `${env().APP_URL}/${path}/${await issueToken(user.id, purpose, clock)}${/^\?next=%2F[\w%.-]*$/.test(String(payload.next ?? "")) ? payload.next : ""}` };
  },
});

export const TEMPLATES: Record<string, TemplateDef> = {
  activation: tokenTemplate("activation", "aktivasyon", "Hesabını etkinleştir", "Hesabın oluşturuldu. Parolanı belirleyip etkinleştirmek için aşağıdaki bağlantıyı kullan:", "72 saat"),
  password_reset: tokenTemplate("password_reset", "sifre-sifirla", "Parola sıfırlama", "Parolanı sıfırlamak için aşağıdaki bağlantıyı kullan:", "1 saat"),
  // Kişisel veri (öğrenci no, not ortalaması…) hiçbir e-postaya girmez.
  application_received: {
    label: "Başvuru alındı",
    vars: ["ad", "etkinlik", "baglanti"],
    required: ["baglanti"],
    subject: "Başvurun alındı — {{etkinlik}}",
    body: "Merhaba {{ad}},\n\n{{etkinlik}} için başvurun alındı. Son başvuru tarihine kadar başvurunu güncelleyebilir, durumunu şuradan takip edebilirsin:\n\n{{baglanti}}\n\nBAÜN Game Jam",
    resolve: async (p) => {
      const ad = await userName(p.userId);
      return ad ? { ad, etkinlik: s(p.eventName, 100), baglanti: applyUrl(p.eventSlug) } : null;
    },
  },
  admission_offer: {
    label: "Katılım daveti",
    vars: ["ad", "etkinlik", "son_tarih", "baglanti"],
    required: ["baglanti"],
    subject: "Katılım daveti — {{etkinlik}}",
    body: "Merhaba {{ad}},\n\n{{etkinlik}} için kabul edildin! Katılımını {{son_tarih}} tarihine kadar aşağıdaki sayfadan onaylayabilir veya reddedebilirsin:\n\n{{baglanti}}\n\nSüre içinde onaylanmayan davetler otomatik olarak yedek adaya devredilir.\n\nBAÜN Game Jam",
    resolve: async (p) => {
      const ad = await userName(p.userId);
      return ad ? { ad, etkinlik: s(p.eventName, 100), son_tarih: s(p.deadlineText, 80), baglanti: applyUrl(p.eventSlug) } : null;
    },
  },
  announcement: {
    label: "Duyuru",
    vars: ["baslik", "mesaj"],
    required: ["mesaj"],
    subject: "{{baslik}}",
    body: "{{mesaj}}\n\nBAÜN Game Jam",
    resolve: async (p) => ({ baslik: s(p.title, 120), mesaj: s(p.body, 4000) }),
  },
  reminder: {
    label: "Hatırlatma",
    vars: ["ad", "baslik", "mesaj", "baglanti"],
    required: ["mesaj"],
    subject: "{{baslik}}",
    body: "Merhaba {{ad}},\n\n{{mesaj}}\n\n{{baglanti}}\n\nBAÜN Game Jam",
    resolve: async (p) => {
      const ad = await userName(p.userId);
      return ad ? { ad, baslik: s(p.title, 120), mesaj: s(p.body, 1000), baglanti: `${env().APP_URL}${s(p.link, 200)}` } : null;
    },
  },
  certificate_revoked: {
    label: "Sertifika iptali",
    vars: ["etkinlik", "seri_no"],
    required: ["seri_no"],
    subject: "Sertifika iptali — {{etkinlik}}",
    body: "{{etkinlik}} etkinliğine ait {{seri_no}} seri numaralı sertifikanız organizatör tarafından iptal edilmiştir.\n\nBAÜN Game Jam",
    resolve: async (p) => ({ etkinlik: s(p.eventName, 100), seri_no: s(p.serial, 40) }),
  },
};

/** Bilinmeyen yer tutucu olduğu gibi kalır; değerler yeniden taranmaz (değerin içindeki {{…}} genişlemez). */
export const fill = (text: string, vars: Vars) => text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (Object.prototype.hasOwnProperty.call(vars, k) ? vars[k]! : m));

export async function render(template: string, payload: Record<string, unknown>, clock: Clock = systemClock): Promise<Rendered> {
  const def = Object.prototype.hasOwnProperty.call(TEMPLATES, template) ? TEMPLATES[template]! : null;
  if (!def) return null;
  const vars = await def.resolve(payload, clock);
  if (!vars) return null;
  const [custom] = await db().select().from(emailTemplates).where(eq(emailTemplates.key, template)).limit(1);
  // Konu tek satır olmalı: başlık enjeksiyonuna karşı satır sonları temizlenir.
  return { subject: fill(custom?.subject ?? def.subject, vars).replace(/[\r\n]+/g, " "), text: fill(custom?.body ?? def.body, vars) };
}
