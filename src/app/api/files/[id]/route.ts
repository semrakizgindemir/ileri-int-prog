import { NextResponse, type NextRequest } from "next/server";
import { toPublicError } from "@/lib/errors";
import { getCurrentUser } from "@/modules/identity/context";
import { openFile } from "@/modules/files/service";

/** Yetki kontrollü indirme. Kullanıcı dosyası bu origin'de ASLA satır içi gösterilmez/çalıştırılmaz. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const current = await getCurrentUser();
  if (!current) return new NextResponse("Not found", { status: 404 }); // oturumsuz = varlık bilgisi yok
  try {
    const { file, data } = await openFile(current.actor, (await params).id);
    const ext = file.detectedType === "jpeg" ? "jpg" : file.detectedType;
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(data.length),
        // Orijinal ad başlığa konmaz (başlık enjeksiyonu/özel karakter riski): güvenli, tahmin edilemez ad.
        "Content-Disposition": `attachment; filename="dosya-${file.id.slice(0, 8)}.${ext}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return new NextResponse("Not found", { status: toPublicError(e).status === 404 ? 404 : 500 });
  }
}
