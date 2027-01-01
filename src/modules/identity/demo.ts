import "server-only";
import { systemClock, type Clock } from "@/lib/clock";
import { env } from "@/lib/env";
import { conflict, notFound, rateLimited } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { hit } from "./rate-limit";
import * as repo from "./repo";
import { createSession, revokeSessionByToken } from "./session";

/** Örnek hesaplar (db/seed): `<anahtar>@demo.example`. Başka hiçbir hesap parolasız açılamaz. */
export const DEMO_ACCOUNTS = ["aday", "katilimci", "egitmen", "yardimci", "juri", "organizator", "admin"] as const;
export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];
const emailOf = (a: DemoAccount) => `${a}@demo.example`;

/** Parolasız örnek giriş. DEMO_LOGIN kapalıysa yokmuş gibi davranır. Önceki oturum kapatılır. */
export async function demoLogin(account: string, currentToken: unknown, ctx: { ip?: string; userAgent?: string }, clock: Clock = systemClock) {
  const key = DEMO_ACCOUNTS.find((a) => a === account);
  if (!env().DEMO_LOGIN || !key) throw notFound();
  if (!(await hit(`demo:ip:${ctx.ip ?? "unknown"}`, 120, 3600, clock)).allowed) throw rateLimited();
  const user = await repo.findUserByEmail(emailOf(key));
  if (!user?.isActive) throw notFound("Örnek hesap bulunamadı.");
  if (currentToken) await revokeSessionByToken(currentToken, clock);
  const session = await createSession(user.id, ctx.userAgent, clock);
  await recordAudit({ actorUserId: user.id, action: "auth.demo_login", resourceType: "user", resourceId: user.id });
  return session;
}

/** Gösterimde bir ziyaretçi örnek hesabı kilitleyip sonrakilere kapatamasın. */
export function assertNotDemoAccount(email: string) {
  if (env().DEMO_LOGIN && DEMO_ACCOUNTS.some((a) => emailOf(a) === email)) throw conflict("Örnek hesaplarda bu işlem kapalı; kendi açtığın bir hesapla dene.");
}
