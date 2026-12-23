import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/csrf";
import { notFound, toPublicError, validationError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getTranscriptLimitBytes, uploadTranscript } from "@/modules/applications/service";
import { getEventBySlug } from "@/modules/events/service";
import { readLimited } from "@/modules/files/inspect";
import { getCurrentUser } from "@/modules/identity/context";
import { limitWrites } from "@/modules/identity/rate-limit";

const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Transkript yükleme: ham ikili gövde (multipart değil) → akış sınırlı okunur, bellek şişmez.
 * Sıra: köken denetimi (CSRF) → oturum → etkinlik → boyut ön kontrolü → akışta sınır → içerik denetimi (files).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(req.headers);
    const current = await getCurrentUser();
    if (!current) return json({ error: "Oturum açmanız gerekiyor." }, 401);
    await limitWrites(current.user.id);
    const event = await getEventBySlug((await params).slug);
    if (!event || event.status !== "published") throw notFound();

    const maxBytes = await getTranscriptLimitBytes(event.id);
    const declared = Number(req.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) throw validationError(`Dosya en fazla ${Math.floor(maxBytes / 1024 / 1024)} MB olabilir.`);

    let name = "dosya";
    try { name = decodeURIComponent(req.headers.get("x-file-name") ?? "dosya").slice(0, 300); } catch { /* geçersiz kodlama: varsayılan ad */ }
    const data = await readLimited(req.body, maxBytes);
    return json(await uploadTranscript(current.actor, event.id, data, name), 201);
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("upload failed", e, { module: "upload" });
    return json({ error: message }, status);
  }
}
