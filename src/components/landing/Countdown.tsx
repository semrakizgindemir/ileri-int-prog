"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

function parts(target: number, now: number) {
  const t = Math.max(0, target - now);
  return [
    { label: "GÜN", v: Math.floor(t / 864e5) },
    { label: "SAAT", v: Math.floor(t / 36e5) % 24 },
    { label: "DK", v: Math.floor(t / 6e4) % 60 },
    { label: "SN", v: Math.floor(t / 1e3) % 60 },
  ];
}

export default function Countdown({ target, label = "Etkinlik başlangıcına kalan süre", compact = false }: { target: string; label?: string; compact?: boolean }) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState<number | null>(null); // SSR/hydration uyumu için ilk render boş

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);

  const items = parts(end, now ?? end).slice(0, compact ? 3 : 4);
  return (
    <div role="timer" aria-label={label} className="flex flex-wrap gap-2 font-mono sm:gap-3">
      {items.map((it) => (
        <div key={it.label} className={`border-[3px] border-[var(--shadow-c)] bg-surface text-center text-fg shadow-[4px_4px_0_var(--shadow-c)] ${compact ? "min-w-[4.8rem] p-2" : "min-w-[4.2rem] p-2 sm:min-w-[5.5rem] sm:p-3"}`}>
          <div className="relative h-9 overflow-hidden text-3xl font-bold text-accent tabular-nums">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={now === null ? "x" : it.v}
                initial={{ y: 28, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -28, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="absolute inset-0"
              >
                {now === null ? "--" : String(it.v).padStart(2, "0")}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="mt-1 font-mono text-[10px] tracking-widest text-muted">{it.label}</div>
        </div>
      ))}
    </div>
  );
}
