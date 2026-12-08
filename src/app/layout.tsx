import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "BAÜN Game Jam — Oyun Geliştirme Kampı ve Game Jam Platformu",
  description:
    "Balıkesir Üniversitesi oyun geliştirme kampı ve Game Jam etkinliklerini başvurudan arşive kadar yöneten platform.",
};

// Tema, ilk boyamadan önce uygulanır; yanıp sönme (FOUC) olmaz.
const themeInit = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
