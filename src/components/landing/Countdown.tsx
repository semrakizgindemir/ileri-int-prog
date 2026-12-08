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

export default function Countdown({ target }: { target: string }) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState<number | null>(null); // SSR/hydration uyumu için ilk render boş

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);

  const items = parts(end, now ?? end);
  return (
    <div role="timer" aria-label="Etkinlik başlangıcına kalan süre" className="flex gap-3 font-mono">
      {items.map((it) => (
        <div key={it.label} className="min-w-[5.5rem] rounded-xl border border-line bg-surface/70 p-3 text-center backdrop-blur">
          <div className="relative h-9 overflow-hidden text-3xl font-bold text-accent-3 tabular-nums">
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
          <div className="mt-1 text-[10px] tracking-widest text-muted">{it.label}</div>
        </div>
      ))}
    </div>
  );
}
