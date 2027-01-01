import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { can, type Action, type Resource } from "./authorization";
import { sessionCookie } from "./cookie";
import { loadActor } from "./service";
import { limitWrites } from "./rate-limit";
import { validateSession } from "./session";

export async function setSessionCookie(token: string, expiresAt: Date) {
  const { name, secure } = sessionCookie();
  (await cookies()).set(name, token, { httpOnly: true, secure, sameSite: "lax", path: "/", expires: expiresAt });
}
export async function clearSessionCookie() {
  // delete() Secure eklemez; tarayıcı __Host- çerezi için Secure'suz Set-Cookie'yi yok sayar. Aynı niteliklerle süresi sıfırlanır.
  const { name, secure } = sessionCookie();
  (await cookies()).set(name, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}
export async function getSessionToken() {
  return (await cookies()).get(sessionCookie().name)?.value;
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

/**
 * Oturumsuzsa girişe yönlendirir ve girişten sonra istenen sayfaya döndürür: QR yoklama ve e-posta bağlantıları kaybolmaz.
 * Açık yönlendirme `safeNext` ile engellenir.
 */
export async function requireUser(next?: string) {
  const current = await getCurrentUser();
  if (!current) {
    const to = next ?? (await headers()).get("x-path");
    redirect(to && to !== "/panel" ? `/giris?next=${encodeURIComponent(to)}` : "/giris");
  }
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
