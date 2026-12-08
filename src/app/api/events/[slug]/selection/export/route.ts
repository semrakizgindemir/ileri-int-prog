import { NextResponse } from "next/server";
import { toPublicError } from "@/lib/errors";
import { getEventBySlug } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";
import { exportSelectionCsv } from "@/modules/selection/service";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const session = await getCurrentUser();
  if (!session) return new NextResponse(null, { status: 404 });
  const { slug } = await ctx.params;
  const event = await getEventBySlug(slug);
  if (!event) return new NextResponse(null, { status: 404 });
  try {
    const csv = await exportSelectionCsv(session.actor, event.id);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="basvurular-${event.slug}.csv"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    const { status } = toPublicError(e);
    return new NextResponse(null, { status });
  }
}
