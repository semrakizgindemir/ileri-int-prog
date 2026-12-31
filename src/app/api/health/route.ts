import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** Yayın hattı ve izleme için: uygulama açık ve veritabanına ulaşıyor mu? Ayrıntı söylemez. */
export async function GET() {
  const ok = await db().execute(sql`select 1`).then(() => true, (e) => { logError("health check failed", e, { module: "health" }); return false; });
  return NextResponse.json({ status: ok ? "ok" : "unavailable" }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
