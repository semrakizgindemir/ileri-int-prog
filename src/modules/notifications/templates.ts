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

export const renderers: Record<string, Renderer> = {
  password_reset: tokenMail("password_reset", "sifre-sifirla", "Parola sıfırlama", "Parolanı sıfırlamak için aşağıdaki bağlantıyı kullan:", "1 saat"),
  activation: tokenMail("activation", "aktivasyon", "Hesabını etkinleştir", "Hesabın oluşturuldu. Parolanı belirleyip etkinleştirmek için aşağıdaki bağlantıyı kullan:", "72 saat"),
};

export const render = (template: string, payload: Record<string, unknown>, clock: Clock = systemClock) => renderers[template]?.(payload, clock) ?? Promise.resolve(null);
