import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { systemClock, type Clock } from "@/lib/clock";
import { env } from "@/lib/env";

export type QrPayload = { e: string; s: string; exp: number; n: string };

function hmac(data: string): string {
  return createHmac("sha256", env().AUTH_SECRET).update(`qr-att:${data}`).digest("base64url");
}

/** İmzalı, kısa ömürlü QR yoklama jetonu üretir (PDF 08, kabul 08). */
export function signQrToken(eventId: string, sessionId: string, ttlSeconds: number, clock: Clock = systemClock): { token: string; expiresAt: Date } {
  const exp = Math.floor(clock.now().getTime() / 1000) + ttlSeconds;
  const payload: QrPayload = { e: eventId, s: sessionId, exp, n: randomBytes(6).toString("base64url") };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return { token: `${encoded}.${hmac(encoded)}`, expiresAt: new Date(exp * 1000) };
}

/** İmzayı ve son kullanma süresini sunucu saatiyle doğrular. Süresi dolmuşsa `{ ok: false, reason: "expired" }`. */
export function verifyQrToken(
  token: string,
  clock: Clock = systemClock,
): { ok: true; eventId: string; sessionId: string; exp: number } | { ok: false; reason: "invalid" | "expired" } {
  const parts = token.trim().split(".");
  if (parts.length !== 2) return { ok: false, reason: "invalid" };
  const [encoded, sig] = parts as [string, string];
  const expected = hmac(encoded);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { ok: false, reason: "invalid" };
  }
  try {
    const p = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<QrPayload>;
    if (typeof p.e !== "string" || typeof p.s !== "string" || typeof p.exp !== "number") return { ok: false, reason: "invalid" };
    if (Math.floor(clock.now().getTime() / 1000) > p.exp) return { ok: false, reason: "expired" };
    return { ok: true, eventId: p.e, sessionId: p.s, exp: p.exp };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}
