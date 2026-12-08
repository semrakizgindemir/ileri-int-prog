import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { systemClock, type Clock } from "@/lib/clock";
import { env } from "@/lib/env";

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const hmac = (payload: string) =>
  createHmac("sha256", env().AUTH_SECRET).update(`game-preview:${payload}`).digest("base64url");

/**
 * Yayınlanmamış ama kesinleşmiş/hazır HTML5 oyun sürümü için kısa ömürlü imzalı önizleme jetonu.
 * Yalnızca sunucuda yetkisi doğrulanmış organizatör, atanan jüri ve aktif takım üyesi için üretilir.
 */
export function signGamePreviewToken(versionId: string, ttlSeconds = 1800, clock: Clock = systemClock): string {
  const exp = Math.floor(clock.now().getTime() / 1000) + ttlSeconds;
  const payload = b64u(JSON.stringify({ v: versionId, exp }));
  return `${payload}.${hmac(payload)}`;
}

export function verifyGamePreviewToken(token: string, expectedVersionId: string, clock: Clock = systemClock): boolean {
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = hmac(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { v?: string; exp?: number };
    if (data.v !== expectedVersionId || typeof data.exp !== "number") return false;
    return Math.floor(clock.now().getTime() / 1000) < data.exp;
  } catch {
    return false;
  }
}
