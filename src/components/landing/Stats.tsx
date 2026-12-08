"use client";

import { animate, useInView } from "motion/react";
import { useEffect, useRef } from "react";
import type { LandingStats } from "@/lib/landing-types";

function Counter({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, to, { duration: 1.6, ease: "easeOut", onUpdate: (v) => { el.textContent = String(Math.round(v)); } });
    return () => c.stop();
  }, [inView, to]);

  return <span ref={ref}>{to}</span>;
}

export default function Stats({ stats }: { stats: LandingStats }) {
  const items = [
    { label: "Etkinlik", value: stats.events },
    { label: "Katılımcı", value: stats.participants },
    { label: "Eğitmen", value: stats.instructors },
  ];
  return (
    <section className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-6 py-20 md:grid-cols-3" aria-label="İstatistikler">
      {items.map((s) => (
        <div key={s.label} className="px-card p-6">
          <div className="font-mono text-4xl font-bold text-accent md:text-5xl">
            <Counter to={s.value} />
          </div>
          <div className="mt-2 font-medium text-muted">{s.label}</div>
        </div>
      ))}
    </section>
  );
}
