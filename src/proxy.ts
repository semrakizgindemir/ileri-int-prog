import { NextResponse, type NextRequest } from "next/server";

/**
 * Ayrı oyun origin'i izolasyonu (PDF 24, kabul 23).
 * - `GAME_ORIGIN` host'undan gelen isteklerde YALNIZCA `/g/*` rotasına izin verilir.
 * - Ana uygulama host'undan `/g/*` rotasına erişim 404 ile engellenir (oturum çerezleri izole kalır).
 */
export function isGameHost(hostHeader: string | null, gameOriginUrl: string | undefined): boolean {
  if (!hostHeader || !gameOriginUrl) return false;
  try {
    return hostHeader.toLowerCase() === new URL(gameOriginUrl).host.toLowerCase();
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host");
  const gameOrigin = process.env.GAME_ORIGIN;
  const appUrl = process.env.APP_URL;

  const sameHost = (() => {
    try {
      return !!gameOrigin && !!appUrl && new URL(gameOrigin).host.toLowerCase() === new URL(appUrl).host.toLowerCase();
    } catch {
      return false;
    }
  })();

  if (!sameHost) {
    const onGameHost = isGameHost(host, gameOrigin);
    if (onGameHost && !pathname.startsWith("/g/")) {
      return new NextResponse("Not Found", { status: 404 });
    }
    if (!onGameHost && pathname.startsWith("/g/")) {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
