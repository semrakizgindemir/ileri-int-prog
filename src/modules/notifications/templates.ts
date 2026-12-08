import { env } from "@/lib/env";
import { systemClock, type Clock } from "@/lib/clock";
import { getUserForMail, issueToken } from "../identity/service";

export type Rendered = { subject: string; text: string } | null;
type Renderer = (payload: Record<string, unknown>, clock: Clock) => Promise<Rendered>;

/**
 * Jetonlu e-postalarda ham jeton kuyruğa/DB'ye yazılmaz: gönderim anında üretilir.
 * Böylece her yeniden deneme yeni bir bağlantı üretir (öncekini geçersiz kılar) ve sızan bir outbox tablosu işe yaramaz.
 */
const tokenMail = (purpose: "activation" | "password_reset", path: string, subject: string, intro: string, ttl: string): Renderer =>
  async (payload, clock) => {
    const user = await getUserForMail(String(payload.userId ?? ""));
    if (!user) return null; // alıcı yok/pasif: gönderilmez
    const token = await issueToken(user.id, purpose, clock);
    return {
      subject,
      text: `Merhaba ${user.fullName},\n\n${intro}\n\n${env().APP_URL}/${path}/${token}\n\nBu bağlantı ${ttl} geçerlidir ve yalnızca bir kez kullanılabilir. Bu işlemi sen başlatmadıysan bu e-postayı yok sayabilirsin.\n\nBAÜN Game Jam`,
    };
  };

/** Başvuru alındı bildirimi: yalnızca etkinlik adı ve bağlantı; kişisel veri (öğrenci no, not ortalaması…) e-postaya girmez. */
const applicationReceived: Renderer = async (payload) => {
  const user = await getUserForMail(String(payload.userId ?? ""));
  if (!user) return null;
  const name = String(payload.eventName ?? "etkinlik").slice(0, 100);
  const slug = encodeURIComponent(String(payload.eventSlug ?? ""));
  return {
    subject: `Başvurun alındı — ${name}`,
    text: `Merhaba ${user.fullName},\n\n${name} için başvurun alındı. Son başvuru tarihine kadar başvurunu güncelleyebilir, durumunu şuradan takip edebilirsin:\n\n${env().APP_URL}/etkinlik/${slug}/basvuru\n\nBAÜN Game Jam`,
  };
};

/** Kabul daveti bildirimi: kişisel veri içermez; aday onay/ret için kendi başvuru sayfasına yönlendirilir. */
const admissionOffer: Renderer = async (payload) => {
  const user = await getUserForMail(String(payload.userId ?? ""));
  if (!user) return null;
  const name = String(payload.eventName ?? "etkinlik").slice(0, 100);
  const slug = encodeURIComponent(String(payload.eventSlug ?? ""));
  const deadline = String(payload.deadlineText ?? "").slice(0, 80);
  return {
    subject: `Katılım daveti — ${name}`,
    text: `Merhaba ${user.fullName},\n\n${name} için kabul edildin! Katılımını ${deadline ? `${deadline} tarihine kadar ` : ""}aşağıdaki sayfadan onaylayabilir veya reddedebilirsin:\n\n${env().APP_URL}/etkinlik/${slug}/basvuru\n\nSüre içinde onaylanmayan davetler otomatik olarak yedek adaya devredilir.\n\nBAÜN Game Jam`,
  };
};

const announcementMail: Renderer = async (payload) => {
  const title = String(payload.title ?? "Duyuru").slice(0, 120);
  const body = String(payload.body ?? "").slice(0, 4000);
  return { subject: title, text: `${body}\n\nBAÜN Game Jam` };
};

const certificateRevokedMail: Renderer = async (payload) => {
  const serial = String(payload.serial ?? "").slice(0, 40);
  const eventName = String(payload.eventName ?? "etkinlik").slice(0, 100);
  return {
    subject: `Sertifika iptali — ${eventName}`,
    text: `${eventName} etkinliğine ait ${serial} seri numaralı sertifikanız organizatör tarafından iptal edilmiştir.\n\nBAÜN Game Jam`,
  };
};

export const renderers: Record<string, Renderer> = {
  application_received: applicationReceived,
  admission_offer: admissionOffer,
  announcement: announcementMail,
  certificate_revoked: certificateRevokedMail,
  password_reset: tokenMail("password_reset", "sifre-sifirla", "Parola sıfırlama", "Parolanı sıfırlamak için aşağıdaki bağlantıyı kullan:", "1 saat"),
  activation: tokenMail("activation", "aktivasyon", "Hesabını etkinleştir", "Hesabın oluşturuldu. Parolanı belirleyip etkinleştirmek için aşağıdaki bağlantıyı kullan:", "72 saat"),
};

export const render = (template: string, payload: Record<string, unknown>, clock: Clock = systemClock) => renderers[template]?.(payload, clock) ?? Promise.resolve(null);
