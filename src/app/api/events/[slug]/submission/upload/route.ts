import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/csrf";
import { toPublicError } from "@/lib/errors";
import { getEventBySlug, getSetting } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";
import { limitWrites } from "@/modules/identity/rate-limit";
import { readLimited } from "@/modules/files/inspect";
import { uploadHtml5Version } from "@/modules/submissions/service";
import { getMyActiveTeam } from "@/modules/teams/service";

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(req.headers);
    const session = await getCurrentUser();
    if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
    await limitWrites(session.user.id);
    const { slug } = await ctx.params;
    const event = await getEventBySlug(slug);
    if (!event) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });

    const myTeam = await getMyActiveTeam(session.actor, event.id);
    if (!myTeam) return NextResponse.json({ error: "Aktif bir takımın bulunmuyor." }, { status: 403 });

    const maxBytes = (await getSetting(event.id, "upload.game_max_mb")) * 1024 * 1024;
    const lenHeader = Number(req.headers.get("content-length") ?? "0");
    if (lenHeader > maxBytes) return NextResponse.json({ error: "Dosya boyutu sınırı aşıyor." }, { status: 413 });

    // Akış sınırlı okunur: content-length yalan söylese veya hiç gelmese de bellek şişmez.
    const buf = await readLimited(req.body, maxBytes);
    if (buf.length === 0) return NextResponse.json({ error: "Geçersiz dosya boyutu." }, { status: 400 });

    const notes = decodeURIComponent(req.headers.get("x-version-notes") ?? "");
    const ver = await uploadHtml5Version(session.actor, event.id, myTeam.team.id, { zipData: buf, notes });
    return NextResponse.json({ versionId: ver.id, versionNo: ver.versionNo, fileCount: ver.fileCount }, { status: 201 });
  } catch (e) {
    const { status, message } = toPublicError(e);
    return NextResponse.json({ error: message }, { status });
  }
}
