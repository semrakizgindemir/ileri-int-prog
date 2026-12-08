import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/pixelify-sans";
import "@fontsource/press-start-2p";
import "./globals.css";

export const metadata: Metadata = {
  title: "BAUNTEK Game Jam — Oyun Geliştirme Kampı ve Game Jam Platformu",
  description:
    "Balıkesir Üniversitesi oyun geliştirme kampı ve Game Jam etkinliklerini başvurudan arşive kadar yöneten platform.",
};

// İlk boyamadan önce: seçili palet uygulanır; açılış animasyonu bu oturumda oynadıysa
// ya da hareket azaltma açıksa atlanır (yanıp sönme olmaz).
const init = `try{var d=document.documentElement,p=localStorage.getItem("palette");if(p)d.dataset.palette=p;if(sessionStorage.getItem("intro")==="1"||matchMedia("(prefers-reduced-motion: reduce)").matches)d.dataset.intro="skip"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" data-palette="poster" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: init }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
