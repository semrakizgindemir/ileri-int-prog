import { NextResponse } from "next/server";
import { assertCronRequest } from "@/lib/cron-auth";
import { expireAllOverdueOffers } from "@/modules/admissions/service";
import { cleanupOrphanTranscripts } from "@/modules/applications/service";

export async function GET(req: Request) {
  const denied = assertCronRequest(req);
  if (denied) return denied;
  const [orphanTranscripts, expiredOffers] = await Promise.all([cleanupOrphanTranscripts(), expireAllOverdueOffers()]);
  return NextResponse.json({ orphanTranscripts, expiredOffers });
}
