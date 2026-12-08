import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { sessions, users } from "./schema";
import { looksLikeToken, newToken, sha256 } from "./tokens";

// Oturum süreleri: mutlak 7 gün, boşta 12 saat. İleride yönetim ayarına taşınabilir.
const ABSOLUTE_MS = 7 * 24 * 3600_000;
const IDLE_MS = 12 * 3600_000;
const TOUCH_AFTER_MS = 60_000; // her istekte yazmamak için

export async function createSession(userId: string, userAgent: string | undefined, clock: Clock = systemClock) {
  const { token, hash } = newToken();
  const now = clock.now();
  const expiresAt = new Date(now.getTime() + ABSOLUTE_MS);
  await db().insert(sessions).values({ userId, tokenHash: hash, userAgent: userAgent?.slice(0, 300), createdAt: now, lastSeenAt: now, expiresAt });
  return { token, expiresAt };
}

/** Geçerli oturumun sahibini döndürür; iptal edilmiş, süresi dolmuş, boşta kalmış veya pasif kullanıcının oturumu null. */
export async function validateSession(token: unknown, clock: Clock = systemClock) {
  if (!looksLikeToken(token)) return null;
  const now = clock.now();
  const [row] = await db()
    .select({ sessionId: sessions.id, userId: sessions.userId, lastSeenAt: sessions.lastSeenAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(
      eq(sessions.tokenHash, sha256(token)),
      isNull(sessions.revokedAt),
      gt(sessions.expiresAt, now),
      gt(sessions.lastSeenAt, new Date(now.getTime() - IDLE_MS)),
      eq(users.isActive, true),
    ))
    .limit(1);
  if (!row) return null;
  if (now.getTime() - row.lastSeenAt.getTime() > TOUCH_AFTER_MS) {
    await db().update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, row.sessionId));
  }
  return { sessionId: row.sessionId, userId: row.userId };
}

export async function revokeSessionByToken(token: unknown, clock: Clock = systemClock) {
  if (!looksLikeToken(token)) return;
  await db().update(sessions).set({ revokedAt: clock.now() }).where(and(eq(sessions.tokenHash, sha256(token)), isNull(sessions.revokedAt)));
}

/** Kullanıcının tüm oturumlarını (isteğe bağlı biri hariç) iptal eder: şifre değişimi/sıfırlama/pasifleştirme sonrası. */
export async function revokeAllSessions(userId: string, exceptSessionId?: string, clock: Clock = systemClock, x: Pick<ReturnType<typeof db>, "update"> = db()) {
  const conds = [eq(sessions.userId, userId), isNull(sessions.revokedAt)];
  if (exceptSessionId) conds.push(ne(sessions.id, exceptSessionId));
  await x.update(sessions).set({ revokedAt: clock.now() }).where(and(...conds));
}
