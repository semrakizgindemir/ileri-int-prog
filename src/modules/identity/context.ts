import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { can, type Action, type Resource } from "./authorization";
import { loadActor } from "./service";
import { limitWrites } from "./rate-limit";
import { validateSession } from "./session";

const PROD = process.env.NODE_ENV === "production";
// __Host- öneki: çerez yalnızca Secure + Path=/ + Domain'siz kabul edilir (alt alan adlarından çerez enjeksiyonu engellenir).
export const SESSION_COOKIE = PROD ? "__Host-session" : "session";

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: PROD, sameSite: "lax", path: "/", expires: expiresAt });
}
export async function clearSessionCookie() {
  // delete() Secure eklemez; tarayıcı __Host- çerezi için Secure'suz Set-Cookie'yi yok sayar. Aynı niteliklerle süresi sıfırlanır.
  (await cookies()).set(SESSION_COOKIE, "", { httpOnly: true, secure: PROD, sameSite: "lax", path: "/", maxAge: 0 });
}
export async function getSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** İstemci IP'si hız sınırı içindir. Vercel/proxy bu başlığı kendisi yazar; doğrudan internete açık dağıtımda proxy arkasında çalıştırın. */
export async function requestContext() {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return { ip: ip || undefined, userAgent: h.get("user-agent") ?? undefined };
}

/** İstek başına bir kez çözülür (React cache). Her sayfa/action yetkiyi KENDİ çağırır; layout'a güvenilmez. */
export const getCurrentUser = cache(async () => {
  const session = await validateSession(await getSessionToken());
  if (!session) return null;
  const loaded = await loadActor(session.userId);
  return loaded ? { ...loaded, sessionId: session.sessionId } : null;
});

/** Oturumsuzsa girişe yönlendirir; `next` verilirse girişten sonra oraya dönülür (açık yönlendirme `safeNext` ile engellenir). */
export async function requireUser(next?: string) {
  const current = await getCurrentUser();
  if (!current) redirect(next ? `/giris?next=${encodeURIComponent(next)}` : "/giris");
  // Server Action çağrıları (yazma) kullanıcı başına sınırlanır (PDF 23); sayfa görüntüleme sayılmaz.
  if ((await headers()).has("next-action")) await limitWrites(current.user.id);
  return current;
}

/** Yetkisizse 404: kaynağın var olup olmadığı sızdırılmaz. */
export async function requireCan(action: Action, resource: Resource = {}) {
  const current = await requireUser();
  if (!can(current.actor, action, resource)) notFound();
  return current;
}
