"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const START = "nav-start";
/** Bağlantıya basılmadan yapılan geçişler (arama, süzgeç) başladığını bununla duyurur. */
export const navStart = (href: string) => window.dispatchEvent(new CustomEvent(START, { detail: href }));

const key = (u: { pathname: string; search: string }) => { const q = new URLSearchParams(u.search).toString(); return q ? `${u.pathname}?${q}` : u.pathname; };

/**
 * Basılan bağlantının sayfası sunucudan gelene kadar nereye gidildiğini söyler. loading.tsx bu işi yapardı ama ilk yanıtı
 * 200 ile başlatır; yetkisiz sayfaların 404 kodu bozulurdu. `slow`: geçiş gözle görülür sürdü, yükleniyor ekranı gösterilsin.
 */
export function useNavPending(): { path: string; samePage: boolean; slow: boolean } | null {
  const pathname = usePathname(), here = key({ pathname, search: useSearchParams().toString() });
  const [nav, setNav] = useState<{ from: string; path: string; samePage: boolean } | null>(null);
  const [slow, setSlow] = useState<typeof nav>(null); // hangi geçiş uzadı

  useEffect(() => {
    const go = (href: string) => {
      const to = new URL(href, window.location.href);
      if (key(to) !== here) setNav({ from: here, path: to.pathname, samePage: to.pathname === pathname });
    };
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (a?.href && e.defaultPrevented) go(a.href); // geçişi Next üstlendiyse tarayıcınınkini durdurmuştur
    };
    const onStart = (e: Event) => go((e as CustomEvent<string>).detail);
    window.addEventListener("click", onClick);
    window.addEventListener(START, onStart);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener(START, onStart);
      setNav(null); // yeni sayfa geldi; geri tuşuyla buraya dönülünce eski geçiş canlanmasın
    };
  }, [here, pathname]);

  useEffect(() => {
    if (!nav) return;
    const late = setTimeout(() => setSlow(nav), 150);
    const giveUp = setTimeout(() => setNav(null), 20_000); // geçiş yarıda kaldıysa sayfa geri gelsin
    return () => { clearTimeout(late); clearTimeout(giveUp); };
  }, [nav]);

  return nav?.from === here ? { ...nav, slow: slow === nav } : null;
}

/** Ekranın üst kenarında akan ince çizgi. */
export const NavBar = () => <div role="progressbar" aria-label="Sayfa yükleniyor" className="nav-bar" />;
/** Açık sayfalar için: geçiş uzarsa çizgiyi gösterir. */
export function NavProgress() {
  return useNavPending()?.slow ? <NavBar /> : null;
}
