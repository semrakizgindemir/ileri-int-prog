"use client";

import { Bell, ChevronRight, ExternalLink, LogOut, Menu, X } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import ModeToggle from "@/components/ui/ModeToggle";
import { logoutAction } from "@/modules/identity/actions";
import QuickSearch from "./QuickSearch";
import StageTrack from "./StageTrack";

export type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  count?: number;
  /** Parkurdaki durak (0–5). */
  stage?: number;
  /** Üst çubukta doğrudan görünür. */
  top?: boolean;
};
export type NavGroup = { heading?: string; items: NavItem[] };

/** Sunucu yanıtı beklenirken menü öğesinde küçük gösterge (loading.tsx kullanılmaz: 404 durum kodunu bozar). */
function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="ml-auto size-3.5 animate-spin rounded-full border-2 border-muted border-t-transparent" /> : null;
}

/**
 * Panel iskeleti, landing'in diliyle: üst çubuk, (etkinlikte) süreç parkuru, durağın sayfaları için sekmeler.
 * Bütün sayfaların listesi her ekranda "Menü" çekmecesinde durur.
 */
export default function AppShell({
  navLabel, groups, stages, event, crumbs, userName, roleLabel, unreadCount, applicantsHref, children,
}: {
  navLabel: string;
  groups: NavGroup[];
  /** Verilirse parkur çizilir: durak adları ve etkinliğin bulunduğu durak. */
  stages?: { id: string; titles: readonly string[]; phase: number };
  event?: { status: ReactNode; siteHref?: string };
  crumbs: Array<{ href: string; label: string }>;
  userName: string;
  roleLabel: string;
  unreadCount: number;
  applicantsHref?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);
  const all = groups.flatMap((g) => g.items);
  // En uzun eşleşen adres etkindir: alt sayfalarda (örn. başvuru ayrıntısı) üst öğe işaretli kalır.
  const active = all
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const trail = active && !crumbs.some((c) => c.href === active.href) ? [...crumbs, active] : crumbs;
  const initials = userName.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR");
  // Sekmeler: etkinlikte aynı durağın, diğer sayfalarda aynı başlığın kardeşleri.
  const tabs = active?.stage !== undefined
    ? all.filter((i) => i.stage === active.stage)
    : stages ? [] : (groups.find((g) => g.heading && active && g.items.includes(active))?.items ?? []);
  const atRoot = !!stages && pathname === crumbs[crumbs.length - 1]?.href;

  return (
    <>
      <a href="#icerik" className="btn btn-primary skip-link">İçeriğe geç</a>

      {open && <div className="side-back" onClick={close} aria-hidden />}
      <aside className="side" data-open={open} onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
        <div className="flex h-14 shrink-0 items-center justify-between border-b-2 border-line px-4">
          <span className="font-block text-xs">Menü</span>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Menüyü kapat" onClick={close}><X aria-hidden /></button>
        </div>
        <nav aria-label={navLabel} className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
          {groups.map((g, i) => (
            <div key={g.heading ?? i}>
              {g.heading && <div className="px-2.5 pb-1 text-xs font-medium text-muted">{g.heading}</div>}
              <ul>
                {g.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} onClick={close} aria-current={item === active ? "page" : undefined} className="nav-item">
                      {item.icon}<span className="truncate">{item.label}</span><Pending />
                      {!!item.count && <span className="badge plain badge-warn ml-auto">{item.count}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <header className="hd">
        <div className="hd-top">
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Menüyü aç" aria-expanded={open} onClick={() => setOpen(true)}><Menu aria-hidden /></button>
          <Link href="/" className="brand" aria-label="BAÜN Game Jam ana sayfa">
            <span aria-hidden className="brand-logo">▶</span>
            <span className="max-sm:hidden">BAÜN<i>/JAM</i></span>
          </Link>
          <div className="hd-links">
            {all.filter((i) => i.top).map((i) => (
              <Link key={i.href} href={i.href} aria-current={i === active ? "page" : undefined}>{i.label}</Link>
            ))}
          </div>
          <span className="flex-1" />
          <QuickSearch items={all.map(({ href, label, icon }) => ({ href, label, icon }))} applicantsHref={applicantsHref} />
          <ModeToggle />
          <Link href="/panel/bildirimler" className="btn btn-ghost btn-icon relative" aria-label={unreadCount > 0 ? `Bildirimler, ${unreadCount} okunmamış` : "Bildirimler"} title="Bildirimler">
            <Bell aria-hidden />
            {unreadCount > 0 && <span aria-hidden className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center bg-accent px-1 font-mono text-[0.625rem] font-bold text-on-accent">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </Link>
          <Link href="/panel/hesap" className="account" title="Hesabım">
            <span aria-hidden className="account-av">{initials}</span>
            <span className="min-w-0 max-lg:sr-only">
              <span className="block truncate text-[0.8125rem] font-semibold">{userName}</span>
              <span className="block truncate text-xs text-muted">{roleLabel}</span>
            </span>
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="btn btn-ghost btn-icon" aria-label="Çıkış" title="Çıkış"><LogOut aria-hidden /></button>
          </form>
        </div>
        {stages && (
          <StageTrack
            id={stages.id}
            tall={atRoot}
            phase={stages.phase}
            current={active?.stage ?? -1}
            stops={stages.titles.map((title, n) => ({ title, href: all.find((i) => i.stage === n)?.href ?? null }))}
          />
        )}
      </header>

      <main id="icerik" tabIndex={-1} className="mx-auto max-w-[83rem] space-y-6 px-4 py-6 outline-none lg:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <nav aria-label="Konum" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-muted">
              {trail.map((c, i) => {
                const last = i === trail.length - 1;
                return (
                  <li key={c.href} className={`flex items-center gap-1.5 ${last ? "min-w-0" : "hidden shrink-0 sm:flex"}`}>
                    {last ? <span className="truncate font-medium text-fg">{c.label}</span> : <Link href={c.href} className="hover:text-fg">{c.label}</Link>}
                    {!last && <ChevronRight aria-hidden className="size-3.5 opacity-60" />}
                  </li>
                );
              })}
            </ol>
          </nav>
          {event && (
            <div className="flex items-center gap-3 text-[0.8125rem]">
              {event.status}
              {event.siteHref && <Link href={event.siteHref} className="link inline-flex items-center gap-1">Siteyi gör<ExternalLink aria-hidden className="size-3" /></Link>}
            </div>
          )}
        </div>
        {tabs.length > 1 && (
          <nav aria-label="Bölüm sayfaları" className="tabs tabs-section">
            {tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t === active ? "page" : undefined} className="tab">{t.label}<Pending /></Link>)}
          </nav>
        )}
        {children}
      </main>
    </>
  );
}
