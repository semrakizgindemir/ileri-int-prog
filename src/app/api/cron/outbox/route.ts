import { NextResponse } from "next/server";
import { runFrequentJobs } from "@/jobs";
import { assertCronRequest } from "@/lib/cron-auth";

/** Sık çalışan zamanlayıcı ucu: planlı duyurular, hatırlatmalar, e-posta kuyruğu. */
export async function GET(req: Request) {
  const denied = assertCronRequest(req);
  if (denied) return denied;
  return NextResponse.json(await runFrequentJobs());
}
