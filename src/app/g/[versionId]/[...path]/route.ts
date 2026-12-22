import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { gameAssetHeaders } from "@/modules/submissions/game-headers";
import { readPublishedGameAsset } from "@/modules/submissions/service";

/**
 * İzole HTML5 oyun sunumu (PDF 12 & 24, kabul 23).
 * - Yalnızca GAME_ORIGIN üzerinden erişilir (`src/proxy.ts` ana origin'de 404 döner).
 * - Sandbox CSP'de `allow-same-origin` YOKTUR: oyun ana sitenin çerez/DOM/storage alanına erişemez.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ versionId: string; path: string[] }> }) {
  const { versionId, path: segments } = await ctx.params;
  const relPath = segments.join("/");
  const asset = await readPublishedGameAsset(versionId, relPath);
  if (!asset) return new NextResponse("Not Found", { status: 404 });

  const appOrigin = new URL(env().APP_URL).origin;
  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: gameAssetHeaders(asset.mime, appOrigin, "public, max-age=300"),
  });
}
