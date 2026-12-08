import { NextResponse } from "next/server";
import { assertCronRequest } from "@/lib/cron-auth";
import { processOutbox } from "@/modules/notifications/service";

export async function GET(req: Request) {
  const denied = assertCronRequest(req);
  if (denied) return denied;
  return NextResponse.json(await processOutbox());
}
