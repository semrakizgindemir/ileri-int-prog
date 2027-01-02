"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ModeToggle from "@/components/ui/ModeToggle";
import { INTRO_EVENT } from "./HeroStage";

const LINKS = [["/#etkinlik", "Etkinlik"], ["/#oyunlar", "Oyunlar"], ["/arsiv", "Arşiv"]] as const;

/** Açık sayfaların tek üst barı: her sayfada aynı yerde, aynı boyda. Ana sayfada sahnenin üstünde durur. */
export default function SiteNav({ userName, demo }: { userName?: string | null; demo?: boolean }) {
  const home = usePathname() === "/";
  const links = [...LINKS, ...(demo ? [["/gez", "Siteyi gez"] as const] : [])].map(([href, label]) => <Link key={href} href={href}>{label}</Link>);
  return (
    <header className="site-nav" data-over={home}>
      <Link href="/" className="wordmark">BAUNTEK Game Jam</Link>
      <nav aria-label="Ana gezinme" className="site-links">
        {links}
        {home && <button type="button" onClick={() => window.dispatchEvent(new Event(INTRO_EVENT))}>Açılışı oynat</button>}
      </nav>
      <ModeToggle labelled className="site-mode" />
      {userName ? <Link href="/panel" className="site-enter">Panelim</Link> : <Link href="/giris" className="site-enter">Giriş</Link>}
      <button type="button" popoverTarget="site-menu" className="site-icon site-menu-btn" aria-label="Menü"><Menu aria-hidden /></button>
      <div id="site-menu" popover="auto" className="site-menu" onClick={(e) => { if ((e.target as Element).closest("a")) e.currentTarget.hidePopover(); }}>{links}</div>
    </header>
  );
}
