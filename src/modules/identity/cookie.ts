/**
 * Çerez niteliği site adresine bağlıdır. Secure çerezi http://localhost'ta Chrome kabul eder, Safari sessizce atar:
 * ilk sayfa açılır, sonraki tıklama girişe düşer. Yalnızca yerel http adresinde Secure'suz çerez kullanılır.
 * __Host- öneki: çerez yalnızca Secure + Path=/ + Domain'siz kabul edilir (alt alan adlarından çerez enjeksiyonu engellenir).
 */
export function sessionCookie(nodeEnv = process.env.NODE_ENV, appUrl = process.env.APP_URL): { name: string; secure: boolean } {
  const secure = nodeEnv === "production" && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(appUrl ?? "");
  return { name: secure ? "__Host-session" : "session", secure };
}
