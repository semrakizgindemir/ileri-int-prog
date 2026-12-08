import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { expireAllOverdueOffers } from "@/modules/admissions/service";
import { cleanupOrphanTranscripts } from "@/modules/applications/service";

// Harici zamanlayıcı/Vercel Cron bu uca `Authorization: Bearer $CRON_SECRET` ile gelir (fail-closed).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret ?? ""}`;
  const ok = !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new NextResponse("Unauthorized", { status: 401 });
  const [orphanTranscripts, expiredOffers] = await Promise.all([cleanupOrphanTranscripts(), expireAllOverdueOffers()]);
  return NextResponse.json({ orphanTranscripts, expiredOffers });
}
