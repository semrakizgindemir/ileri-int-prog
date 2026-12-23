import { NextResponse, type NextRequest } from "next/server";
import { readImage } from "@/modules/files/service";
import { getCurrentUser } from "@/modules/identity/context";
import { canSeeMediaFile } from "@/modules/media/service";

const missing = () => new NextResponse("Not found", { status: 404 });

/** Yüklenen görseli satır içi gösterir. Yalnızca içerik denetiminden geçmiş PNG/JPEG; görme yetkisi yoksa 404. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const found = await readImage((await params).id);
  if (!found) return missing();
  const isPublic = found.file.purpose === "public_image";
  if (!isPublic && !(await canSeeMediaFile((await getCurrentUser())?.actor ?? null, found.file))) return missing();
  const data = await found.load();
  if (!data) return missing();
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": found.file.mimeType,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": isPublic ? "public, max-age=86400" : "private, max-age=300",
    },
  });
}
