"use client";

import { Search, UserRoundSearch } from "lucide-react";
import { useRouter } from "next/navigation";
import { navStart } from "@/components/ui/nav-pending";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type QuickItem = { href: string; label: string; icon: ReactNode };

/** Ctrl K / ⌘K: menüdeki sayfalara atlama. `applicantsHref` verilirse yazılan metinle aday araması da önerilir. */
export default function QuickSearch({ items, applicantsHref }: { items: QuickItem[]; applicantsHref?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);

  const open = () => { setQ(""); setIndex(0); if (!ref.current?.open) ref.current?.showModal(); };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const needle = q.trim().toLocaleLowerCase("tr-TR");
  const found: QuickItem[] = items.filter((i) => i.label.toLocaleLowerCase("tr-TR").includes(needle));
  if (applicantsHref && needle.length > 1) found.push({ href: `${applicantsHref}?q=${encodeURIComponent(q.trim())}`, label: `Başvurularda “${q.trim()}” ara`, icon: <UserRoundSearch aria-hidden /> });
  const active = Math.min(index, Math.max(0, found.length - 1));

  const go = (href: string) => { ref.current?.close(); navStart(href); router.push(href); };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((active + (e.key === "ArrowDown" ? 1 : found.length - 1)) % Math.max(1, found.length));
    } else if (e.key === "Enter" && found[active]) { e.preventDefault(); go(found[active].href); }
  };

  return (
    <>
      <button type="button" className="side-tool" onClick={open} aria-haspopup="dialog" aria-label="Sayfa veya aday ara" title="Ara (Ctrl K)">
        <Search aria-hidden />
      </button>
      <dialog ref={ref} className="modal modal-search" aria-label="Sayfa veya aday ara" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <input value={q} onChange={(e) => { setQ(e.target.value); setIndex(0); }} onKeyDown={onKeyDown} placeholder="Sayfa adı yaz" aria-label="Arama" autoFocus className="search-input" />
        <ul className="max-h-80 overflow-y-auto p-2">
          {found.map((i, n) => (
            <li key={i.href}>
              <button type="button" className="search-row" data-active={n === active} onClick={() => go(i.href)}>{i.icon}{i.label}</button>
            </li>
          ))}
          {found.length === 0 && <li className="px-3 py-4 text-center text-muted">Sonuç yok</li>}
        </ul>
      </dialog>
    </>
  );
}
