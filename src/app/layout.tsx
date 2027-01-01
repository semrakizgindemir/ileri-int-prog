import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Script from "next/script";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource/press-start-2p"; // etkinlik temasındaki "blok" yazı tipi seçeneği
import "./globals.css";

// Nonce'lu CSP gereği her sayfa istek anında taze nonce ile dinamik işlenir (Next.js 16 CSP kılavuzu).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "BAUNTEK Game Jam — Oyun Geliştirme Kampı ve Game Jam Platformu",
  description:
    "Balıkesir Üniversitesi oyun geliştirme kampı ve Game Jam etkinliklerini başvurudan arşive kadar yöneten platform.",
};

// İlk boyamadan önce (palet seçici yok; palet etkinlik temasından gelir): hareket azaltma açıksa (ya da testler sessionStorage.intro=1 koyduysa)
// açılış hiç oynamaz. Aksi halde açılış her tam sayfa yüklemesinde oynar (yanıp sönme olmaz).
const init = `try{var d=document.documentElement;if(sessionStorage.getItem("intro")==="1"||matchMedia("(prefers-reduced-motion: reduce)").matches)d.dataset.intro="skip"}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Çerezden okunur: sayfa daha ilk çizimde doğru modda gelir (yanıp sönme yok).
  const mode = (await cookies()).get("mode")?.value === "light" ? "light" : "dark";
  return (
    <html lang="tr" data-palette="yagmur" data-mode={mode} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <Script id="palette-init" strategy="beforeInteractive" nonce={nonce} dangerouslySetInnerHTML={{ __html: init }} />
        {children}
      </body>
    </html>
  );
}
