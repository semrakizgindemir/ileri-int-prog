import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processOutbox } from "@/modules/notifications/service";

// Vercel Cron (veya harici zamanlayıcı) bu uca `Authorization: Bearer $CRON_SECRET` ile gelir.
// CRON_SECRET tanımlı değilse uç kapalıdır (fail-closed).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret ?? ""}`;
  const ok = !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new NextResponse("Unauthorized", { status: 401 });
  return NextResponse.json(await processOutbox());
}
