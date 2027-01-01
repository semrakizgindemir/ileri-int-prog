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

/**
 * Ana uygulama için istek başına taze nonce'lu sıkı CSP başlığı (Faz 9.1).
 * Not: `upgrade-insecure-requests` yalnızca HTTPS üretim ortamında açılır ki yerel HTTP geliştirme/E2E bozulmasın.
 */
export function buildAppCsp(
  nonce: string,
  opts: { isDev?: boolean; gameOrigin?: string; appUrl?: string } = {},
): string {
  let frameSrc = "'self'";
  if (opts.gameOrigin) {
    try {
      const origin = new URL(opts.gameOrigin).origin;
      frameSrc = `'self' ${origin}`;
    } catch {
      // Geçersiz URL yoksayılır
    }
  }

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    `frame-src ${frameSrc}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];

  if (opts.appUrl?.startsWith("https://")) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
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

  // `/g/*` (izole HTML5 oyun sandbox CSP) ve `/api/*` (dosya indirme sandbox CSP vb.) kendi başlıklarını yazar.
  if (pathname.startsWith("/g/") || pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildAppCsp(nonce, {
    isDev: process.env.NODE_ENV === "development",
    gameOrigin,
    appUrl,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-path", pathname + request.nextUrl.search); // girişten sonra aynı sayfaya dönmek için (requireUser)
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Oyun yükleme ucu dışarıda: ara katman gövdeyi 10 MB'ta keser, oyun paketi 100 MB olabilir.
  // Uç kendi köken (CSRF), oturum, takım ve boyut denetimini yapar; oyun kökeninde oturum çerezi olmadığından 401/403 döner.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/events/[^/]+/submission/upload).*)"],
};
