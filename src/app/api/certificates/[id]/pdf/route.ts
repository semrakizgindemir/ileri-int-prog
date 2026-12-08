import { NextResponse } from "next/server";
import { toPublicError } from "@/lib/errors";
import { downloadCertificatePdf } from "@/modules/certificates/service";
import { getCurrentUser } from "@/modules/identity/context";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getCurrentUser();
  if (!session) return new NextResponse(null, { status: 404 });
  const { id } = await ctx.params;
  try {
    const { cert, pdf } = await downloadCertificatePdf(session.actor, id);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${cert.serial}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    const { status } = toPublicError(e);
    return new NextResponse(null, { status });
  }
}
