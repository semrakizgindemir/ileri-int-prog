"use client";

import { Bell, ChevronLeft, CircleUser, ExternalLink, LogOut, Shuffle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import ModeToggle from "@/components/ui/ModeToggle";
import { logoutAction } from "@/modules/identity/actions";
import { NavBar, useNavPending } from "@/components/ui/nav-pending";
import QuickSearch from "./QuickSearch";
import Skeleton from "./Skeleton";

export type NavPage = { href: string; label: string };
/** Menüde tek satır. Birden çok sayfası varsa sayfalar içerikte sekme olur; menü satırı ilkine gider. */
export type NavItem = { label: string; icon: ReactNode; pages: [NavPage, ...NavPage[]]; count?: number };

/**
 * Panel iskeleti: solda her sayfada aynı duran menü, sağda içerik. Dar ekranda menü üstte tek satır olur.
 * Panelin adı panele götürür; siteye yalnızca "Siteyi aç" bağlantısı çıkarır.
 */
export default function AppShell({ navLabel, items, event, userName, roleLabel, unreadCount, applicantsHref, demo, children }: {
  navLabel: string;
  items: NavItem[];
  /** Etkinlik çalışma alanındaysa: hangi etkinlik, durumu ve açık sayfası. */
  event?: { name: string; year: number; status: ReactNode; siteHref?: string; base: string };
  userName: string;
  roleLabel: string;
  unreadCount: number;
  applicantsHref?: string;
  /** Gösterim kurulumu: başka role geçiş bağlantısı görünür. */
  demo?: boolean;
  children: ReactNode;
}) {
  const nav = useRef<HTMLElement>(null), current = usePathname(), pending = useNavPending();
  const own = event?.base ?? "/panel";
  // Basılan menü satırı hemen seçilir; sayfası gecikirse yerinde iskeleti görünür. Kabuğun dışına gidiliyorsa içerik yerinde kalır.
  const inside = !!pending && !pending.samePage && (pending.path === own || pending.path.startsWith(`${own}/`));
  const pathname = inside ? pending.path : current, waiting = inside && pending.slow;
  // En uzun eşleşen adres etkindir: alt sayfalarda (örn. başvuru ayrıntısı) üst öğe işaretli kalır.
  const page = items.flatMap((i) => i.pages)
    .filter((p) => pathname === p.href || pathname.startsWith(`${p.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  // Bildirim ve hesap etkinliğin içinde de açılır: soldaki etkinlik menüsü değişmez, yalnızca hiçbir satırı seçili olmaz.
  const here = (path: string) => (pathname === `${own}/${path}` ? "page" as const : undefined);
  const active = event && (here("bildirimler") || here("hesap")) ? undefined : items.find((i) => page && i.pages.includes(page));

  // Dar ekranda menü yana kayar: açık olan satır görünür kalsın.
  useEffect(() => {
    const n = nav.current, a = n?.querySelector<HTMLElement>('[aria-current="page"]');
    if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.clientWidth) / 2;
  }, [active?.label]);

  return (
    <div className="shell">
      <a href="#icerik" className="btn btn-primary skip-link">İçeriğe geç</a>
      <aside className="side">
        <Link href="/panel" className="wordmark" aria-label="BAUNTEK paneli, etkinliklerim">BAUNTEK</Link>
        {event && (
          <div className="side-event">
            <Link href="/panel"><ChevronLeft aria-hidden />Etkinliklerim</Link>
            <b>{event.name}</b>
            <span>{event.year}{event.status}</span>
          </div>
        )}
        <nav ref={nav} aria-label={navLabel} className="side-nav">
          {items.map((i) => (
            <Link key={i.label} href={i.pages[0].href} aria-current={i === active ? "page" : undefined}>
              {i.icon}<span>{i.label}</span>
              {!!i.count && <b className="side-count">{i.count}</b>}
            </Link>
          ))}
        </nav>
        <div className="side-tools">
          <QuickSearch items={[...items.flatMap((i) => i.pages.map((p) => ({ ...p, icon: i.icon }))), ...(event ? [{ href: `${own}/bildirimler`, label: "Bildirimler", icon: <Bell aria-hidden /> }, { href: `${own}/hesap`, label: "Hesabım", icon: <CircleUser aria-hidden /> }] : [])]} applicantsHref={applicantsHref} />
          <Link href={`${own}/bildirimler`} aria-current={here("bildirimler")} className="side-tool" aria-label={unreadCount > 0 ? `Bildirimler, ${unreadCount} okunmamış` : "Bildirimler"} title="Bildirimler">
            <Bell aria-hidden />{unreadCount > 0 && <span aria-hidden className="side-dot">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </Link>
          <Link href={event?.siteHref ?? "/"} className="side-tool side-site" aria-label="Siteyi aç" title="Siteyi aç"><ExternalLink aria-hidden /></Link>
          {demo && <Link href="/gez" className="side-tool" aria-label="Başka rolle gez" title="Başka rolle gez"><Shuffle aria-hidden /></Link>}
          <ModeToggle className="side-tool" />
          <form action={logoutAction}><button type="submit" className="side-tool" aria-label="Çıkış" title="Çıkış"><LogOut aria-hidden /></button></form>
        </div>
        <Link href={`${own}/hesap`} aria-current={here("hesap")} className="side-me" title="Hesabım">
          <CircleUser aria-hidden /><span><b>{userName}</b><small>{roleLabel}</small></span>
        </Link>
      </aside>

      <main id="icerik" tabIndex={-1} className="work">
        {active && active.pages.length > 1 && (
          <nav aria-label={`${active.label} sayfaları`} className="tabs">
            {active.pages.map((p) => <Link key={p.href} href={p.href} aria-current={p === page ? "page" : undefined} className="tab">{p.label}</Link>)}
          </nav>
        )}
        {waiting && <Skeleton kind={/^\/panel\/etkinlik\/[^/]+$/.test(pathname) ? "lead" : "list"} />}
        {/* Aynı sayfanın süzgeci ya da sekmesi değişirken liste yerinde soluklaşır. */}
        <div className={waiting ? "hidden" : `contents ${pending?.slow && pending.samePage ? "stale" : ""}`}>{children}</div>
        {pending?.slow && !waiting && <NavBar />}
      </main>
    </div>
  );
}
