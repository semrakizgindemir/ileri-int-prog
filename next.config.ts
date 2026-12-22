import type { NextConfig } from "next";

// Güvenlik başlıkları (gereksinim 23). CSP, Faz 1'de nonce ile sıkılaştırılacak;
// HTML5 oyunları ayrı bir origin/sandbox iframe içinde çalışacak (gereksinim 24).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: { position: "bottom-right" }, // geliştirme rozeti kenar çubuğundaki hesap alanını örtmesin
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
