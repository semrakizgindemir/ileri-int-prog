import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/csrf";
import { notFound, rateLimited, toPublicError, validationError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventBySlug, getSetting } from "@/modules/events/service";
import { readLimited } from "@/modules/files/inspect";
import { getCurrentUser } from "@/modules/identity/context";
import { hit, limitWrites } from "@/modules/identity/rate-limit";
import { uploadMediaImage } from "@/modules/media/service";
import { uploadTeamImage } from "@/modules/teams/service";

const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Görsel yükleme: `?purpose=media` (galeri) veya `?purpose=team` (takım logosu, oyun görselleri). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(req.headers);
    const current = await getCurrentUser();
    if (!current) return json({ error: "Oturum açmanız gerekiyor." }, 401);
    await limitWrites(current.user.id);
    if (!(await hit(`upload:${current.user.id}`, 60, 3600)).allowed) throw rateLimited();
    const event = await getEventBySlug((await params).slug);
    if (!event) throw notFound();
    const upload = req.nextUrl.searchParams.get("purpose") === "team" ? uploadTeamImage : uploadMediaImage;

    const maxBytes = (await getSetting(event.id, "upload.media_max_mb")) * 1024 * 1024;
    if (Number(req.headers.get("content-length")) > maxBytes) throw validationError(`Dosya en fazla ${Math.floor(maxBytes / 1024 / 1024)} MB olabilir.`);
    let name = "gorsel";
    try { name = decodeURIComponent(req.headers.get("x-file-name") ?? name).slice(0, 300); } catch { /* geçersiz kodlama: varsayılan ad */ }
    return json(await upload(current.actor, event.id, await readLimited(req.body, maxBytes), name, maxBytes), 201);
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("image upload failed", e, { module: "upload" });
    return json({ error: message }, status);
  }
}
