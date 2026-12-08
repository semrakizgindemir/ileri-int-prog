import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Cron uçları için ortak fail-closed kapı (00-GENEL §4.3).
 * CRON_SECRET tanımlı değilse veya Bearer jetonu eşleşmiyorsa 401 döner.
 */
export function assertCronRequest(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret ?? ""}`;
  const ok = !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  return ok ? null : new NextResponse("Unauthorized", { status: 401 });
}
