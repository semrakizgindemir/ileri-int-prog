"use client";

import { motion, useScroll, useSpring } from "motion/react";
import { useRef } from "react";
import { phases } from "@/lib/landing-data";
import Reveal from "./Reveal";

/** Kaydırdıkça dolan "ilerleme çubuğu" — oyun seviye haritası metaforu. */
export default function PhaseTimeline() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });

  return (
    <section id="surec" className="mx-auto max-w-6xl px-6 py-24">
      <Reveal>
        <p className="font-mono text-xs tracking-widest text-accent">{"// SEVİYE HARİTASI"}</p>
        <h2 className="mt-3 text-4xl font-bold md:text-5xl">Altı seviyede tamamla.</h2>
      </Reveal>

      <ol ref={ref} className="relative mt-14 space-y-8 pl-10 md:pl-14">
        <div className="absolute bottom-2 left-[15px] top-2 w-0.5 bg-line md:left-[23px]" />
        <motion.div
          className="absolute bottom-2 left-[15px] top-2 w-0.5 origin-top bg-gradient-to-b from-accent via-accent-3 to-accent-2 shadow-[var(--glow)] md:left-[23px]"
          style={{ scaleY }}
        />
        {phases.map((p, i) => (
          <li key={p.key} className="relative">
            <span className="absolute -left-10 top-4 grid h-8 w-8 place-items-center rounded-lg border-2 border-accent bg-bg font-mono text-xs font-bold text-accent md:-left-14 md:h-12 md:w-12 md:text-base">
              {i + 1}
            </span>
            <Reveal delay={0.05}>
              <div className="group rounded-2xl border border-line bg-surface/60 p-6 transition hover:-translate-y-1 hover:border-accent hover:shadow-[var(--glow)]">
                <div className="flex items-center gap-3 text-2xl font-bold">
                  <span aria-hidden>{p.icon}</span> {p.title}
                </div>
                <p className="mt-2 text-muted">{p.desc}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
