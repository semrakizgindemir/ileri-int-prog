import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { gameAssetHeaders } from "@/modules/submissions/game-headers";
import { readPreviewGameAsset } from "@/modules/submissions/service";

/**
 * Yayın öncesi yetkili HTML5 oyun önizleme ucu (yalnızca GAME_ORIGIN üzerinde çalışır).
 * Kısa ömürlü HMAC jetonu yol içinde taşındığı için göreceli JS/CSS/görsel istekleri doğal olarak çözümlenir.
 * Sandbox CSP'de `allow-same-origin` YOKTUR (kabul 23).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string; versionId: string; path: string[] }> }) {
  const { token, versionId, path: segments } = await ctx.params;
  const relPath = segments.join("/");
  const asset = await readPreviewGameAsset(versionId, token, relPath);
  if (!asset) return new NextResponse("Not Found", { status: 404 });

  const appOrigin = new URL(env().APP_URL).origin;
  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: gameAssetHeaders(asset.mime, appOrigin, "private, no-store"),
  });
}
