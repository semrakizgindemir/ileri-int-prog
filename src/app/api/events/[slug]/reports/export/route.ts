import { NextResponse } from "next/server";
import { toPublicError } from "@/lib/errors";
import { getEventBySlug } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";
import { exportEventReportCsv, exportEventReportPdf } from "@/modules/reports/service";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const session = await getCurrentUser();
  if (!session) return new NextResponse(null, { status: 404 });
  const { slug } = await ctx.params;
  const event = await getEventBySlug(slug);
  if (!event) return new NextResponse(null, { status: 404 });
  try {
    const asPdf = new URL(req.url).searchParams.get("format") === "pdf";
    const body = asPdf ? new Uint8Array(await exportEventReportPdf(session.actor, event.id)) : await exportEventReportCsv(session.actor, event.id);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": asPdf ? "application/pdf" : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rapor-${event.slug}.${asPdf ? "pdf" : "csv"}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    const { status } = toPublicError(e);
    return new NextResponse(null, { status });
  }
}
