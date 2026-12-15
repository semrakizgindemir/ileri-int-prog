"use client";

import { useSyncExternalStore } from "react";

const PALETTES = [
  { id: "yagmur", label: "Yağmur", colors: ["#0b1220", "#27508a", "#ffc857"] },
  { id: "sis", label: "Sis", colors: ["#0d1a1a", "#6a9a8e", "#f2b84b"] },
  { id: "sonbahar", label: "Sonbahar", colors: ["#1c1410", "#a98660", "#e8892d"] },
  { id: "poster", label: "Afiş (açık)", colors: ["#f6f7f7", "#17305a", "#2f7f6a"] },
] as const;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
function setPalette(id: string) {
  document.documentElement.dataset.palette = id;
  try { localStorage.setItem("palette", id); } catch {}
  listeners.forEach((l) => l());
}
const read = () => document.documentElement.dataset.palette ?? "yagmur";

export default function PalettePicker() {
  const current = useSyncExternalStore(subscribe, read, () => "yagmur");

  return (
    <div role="group" aria-label="Renk paleti" className="flex gap-1 border-[3px] border-[var(--border)] bg-surface p-1">
      {PALETTES.map((p) => (
        <button
          key={p.id}
          onClick={() => setPalette(p.id)}
          aria-label={`${p.label} paleti`}
          aria-pressed={current === p.id}
          title={p.label}
          className={`flex h-6 w-7 overflow-hidden sm:h-7 sm:w-9 border-2 ${current === p.id ? "border-[var(--fg)]" : "border-transparent opacity-70 hover:opacity-100"}`}
        >
          {p.colors.map((c) => <span key={c} className="h-full flex-1" style={{ background: c }} />)}
        </button>
      ))}
    </div>
  );
}
