"use client";

import { useSyncExternalStore } from "react";

const PALETTES = [
  { id: "poster", label: "Poster", colors: ["#17305a", "#2f7f6a", "#2f6fca"] },
  { id: "night", label: "Gece", colors: ["#0b1829", "#5fd0b0", "#6aa8ff"] },
  { id: "retro", label: "Retro", colors: ["#535353", "#f7f7f7", "#2f6fca"] },
] as const;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
function setPalette(id: string) {
  document.documentElement.dataset.palette = id;
  try { localStorage.setItem("palette", id); } catch {}
  listeners.forEach((l) => l());
}
const read = () => document.documentElement.dataset.palette ?? "poster";

export default function PalettePicker() {
  const current = useSyncExternalStore(subscribe, read, () => "poster");

  return (
    <div role="group" aria-label="Renk paleti" className="flex gap-1 border-[3px] border-[var(--border)] bg-surface p-1">
      {PALETTES.map((p) => (
        <button
          key={p.id}
          onClick={() => setPalette(p.id)}
          aria-label={`${p.label} paleti`}
          aria-pressed={current === p.id}
          title={p.label}
          className={`flex h-7 w-9 overflow-hidden border-2 ${current === p.id ? "border-[var(--fg)]" : "border-transparent opacity-70 hover:opacity-100"}`}
        >
          {p.colors.map((c) => <span key={c} className="h-full flex-1" style={{ background: c }} />)}
        </button>
      ))}
    </div>
  );
}
