import { env } from "./env";
import { forbidden } from "./errors";

/**
 * Durum değiştiren route handler'lar için çapraz-site istek koruması (Next server action'ları bunu kendisi yapar, route handler yapmaz).
 * `Origin` başlığı uygulamanın kendi origin'i olmalı; başlık yoksa tarayıcının `Sec-Fetch-Site: same-origin` bildirimi aranır.
 * Çerez zaten SameSite=Lax; bu ikinci katmandır.
 */
export function assertSameOrigin(headers: Headers, appUrl: string = env().APP_URL): void {
  const origin = headers.get("origin");
  if (origin) {
    if (origin !== new URL(appUrl).origin) throw forbidden();
    return;
  }
  if (headers.get("sec-fetch-site") !== "same-origin") throw forbidden();
}
