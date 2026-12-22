"use client";

import { Bell, ChevronRight, LogOut, Menu, X } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { logoutAction } from "@/modules/identity/actions";

export type NavItem = { href: string; label: string; icon: ReactNode; count?: number };
export type NavGroup = { heading?: string; items: NavItem[] };

/** Sunucu yanıtı beklenirken menü öğesinde küçük gösterge (loading.tsx kullanılmaz: 404 durum kodunu bozar). */
function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="ml-auto size-3.5 animate-spin rounded-full border-2 border-muted border-t-transparent" /> : null;
}

/** Panel iskeleti: solda kalıcı menü (dar ekranda çekmece), üstte konum bilgisi ve bildirimler. */
export default function AppShell({
  navLabel, groups, head, crumbs, userName, roleLabel, unreadCount, children,
}: {
  navLabel: string;
  groups: NavGroup[];
  head?: ReactNode;
  crumbs: Array<{ href: string; label: string }>;
  userName: string;
  roleLabel: string;
  unreadCount: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);
  // En uzun eşleşen adres etkindir: alt sayfalarda (örn. başvuru ayrıntısı) üst öğe işaretli kalır.
  const active = groups
    .flatMap((g) => g.items)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const trail = active && !crumbs.some((c) => c.href === active.href) ? [...crumbs, active] : crumbs;
  const initials = userName.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR");

  return (
    <>
      <a href="#icerik" className="btn btn-primary skip-link">İçeriğe geç</a>
      {open && <div className="side-back" onClick={close} aria-hidden />}
      <aside className="side" data-open={open} onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
          <Link href="/" className="text-[0.9375rem] font-bold tracking-tight">BAÜN <span className="text-accent">Game Jam</span></Link>
          <button type="button" className="btn btn-ghost btn-icon btn-sm lg:hidden" aria-label="Menüyü kapat" onClick={close}><X aria-hidden /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {head}
          <nav aria-label={navLabel} className="space-y-4">
            {groups.map((g, i) => (
              <div key={g.heading ?? i}>
                {g.heading && <div className="px-2.5 pb-1 text-xs font-medium text-muted/80">{g.heading}</div>}
                <ul className="space-y-px">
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
        </div>
        <div className="flex shrink-0 items-center gap-2 border-t border-line p-3">
          <Link href="/panel/hesap" onClick={close} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 hover:bg-surface-2" title="Hesabım">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold">{initials}</span>
            <span className="min-w-0">
              <span className="block truncate text-[0.8125rem] font-medium">{userName}</span>
              <span className="block truncate text-xs text-muted">{roleLabel}</span>
            </span>
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="btn btn-ghost btn-icon btn-sm" aria-label="Çıkış" title="Çıkış"><LogOut aria-hidden /></button>
          </form>
        </div>
      </aside>

      <div className="shell-main">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg px-4 lg:px-8">
          <button type="button" className="btn btn-ghost btn-icon -ml-2 lg:hidden" aria-label="Menüyü aç" aria-expanded={open} onClick={() => setOpen(true)}><Menu aria-hidden /></button>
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
          <Link href="/panel/bildirimler" className="btn btn-ghost btn-icon relative" aria-label={unreadCount > 0 ? `Bildirimler, ${unreadCount} okunmamış` : "Bildirimler"} title="Bildirimler">
            <Bell aria-hidden />
            {unreadCount > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-bold text-on-accent">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </Link>
        </div>
        <main id="icerik" tabIndex={-1} className="mx-auto max-w-[76rem] space-y-6 px-4 py-6 outline-none lg:px-8 lg:py-8">{children}</main>
      </div>
    </>
  );
}
