import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rateLimited } from "@/lib/errors";
import { systemClock, type Clock } from "@/lib/clock";
import { rateLimits } from "./schema";
import { sha256 } from "./tokens";

/**
 * Sabit pencereli sayaç. Artırma tek atomik SQL (INSERT … ON CONFLICT DO UPDATE) olduğundan paralel
 * isteklerle sınır aşılamaz. Anahtar özetlenir: ham e-posta/IP veritabanında durmaz.
 */
export async function hit(
  key: string, limit: number, windowSec: number, clock: Clock = systemClock,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const nowMs = clock.now().getTime();
  const winMs = windowSec * 1000;
  const windowStart = new Date(Math.floor(nowMs / winMs) * winMs);
  const [row] = await db()
    .insert(rateLimits)
    .values({ key: sha256(key), windowStart, count: 1 })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  return { allowed: row!.count <= limit, retryAfterSec: Math.ceil((windowStart.getTime() + winMs - nowMs) / 1000) };
}

/** Başarılı girişte e-posta sayacını sıfırlar (meşru kullanıcı cezalandırılmaz). */
export async function reset(key: string, windowSec: number, clock: Clock = systemClock): Promise<void> {
  const winMs = windowSec * 1000;
  const windowStart = new Date(Math.floor(clock.now().getTime() / winMs) * winMs);
  await db().delete(rateLimits).where(sql`${rateLimits.key} = ${sha256(key)} AND ${rateLimits.windowStart} = ${windowStart}`);
}

/** Oturumlu yazma istekleri için ortak sınır: dakikada 120. İş akışlarının üstünde, otomatik istek yağmurunun altında. */
export const WRITES_PER_MINUTE = 120;
export async function limitWrites(userId: string, clock: Clock = systemClock): Promise<void> {
  const { allowed, retryAfterSec } = await hit(`write:${userId}`, WRITES_PER_MINUTE, 60, clock);
  // `digest` tarayıcıya ulaşan tek alandır (mesaj üretimde gizlenir): ekran kalan süreyi buradan okur.
  if (!allowed) throw Object.assign(rateLimited(`Çok hızlı gidiyorsun. ${retryAfterSec} saniye sonra tekrar dene.`), { digest: `BEKLE;${retryAfterSec}` });
}
