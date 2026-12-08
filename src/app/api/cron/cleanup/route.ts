import { NextResponse } from "next/server";
import { assertCronRequest } from "@/lib/cron-auth";
import { expireAllOverdueOffers } from "@/modules/admissions/service";
import { cleanupOrphanTranscripts, purgeExpiredTranscripts } from "@/modules/applications/service";
import { cleanupExpiredAuthRecords } from "@/modules/identity/service";

export async function GET(req: Request) {
  const denied = assertCronRequest(req);
  if (denied) return denied;
  const [orphanTranscripts, expiredOffers, authCleanup, retentionTranscripts] = await Promise.all([
    cleanupOrphanTranscripts(),
    expireAllOverdueOffers(),
    cleanupExpiredAuthRecords(),
    purgeExpiredTranscripts(),
  ]);
  return NextResponse.json({ orphanTranscripts, expiredOffers, authCleanup, retentionTranscripts });
}
