import { NextResponse } from "next/server";
import { runCleanupJobs } from "@/jobs";
import { assertCronRequest } from "@/lib/cron-auth";

export async function GET(req: Request) {
  const denied = assertCronRequest(req);
  if (denied) return denied;
  return NextResponse.json(await runCleanupJobs());
}
