"use client";

import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef } from "react";
import Dino from "@/components/dino/Dino";
import { phases } from "@/lib/landing-data";
import Reveal from "./Reveal";

/** Kaydırdıkça dinozor seviye haritasında aşağı koşar. */
export default function PhaseTimeline() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });
  const top = useTransform(p, [0, 1], ["0%", "calc(100% - 3rem)"]);

  return (
    <section id="surec" className="mx-auto max-w-6xl px-6 py-24">
      <Reveal>
        <p className="font-mono text-xs font-bold tracking-widest text-accent">{"// SEVİYE HARİTASI"}</p>
        <h2 className="mt-3 font-pixel text-4xl font-bold md:text-6xl">Altı seviyede tamamla.</h2>
      </Reveal>

      <ol ref={ref} className="relative mt-14 space-y-8 pl-14 md:pl-20">
        <div className="absolute bottom-0 left-[22px] top-0 w-1 bg-[repeating-linear-gradient(to_bottom,var(--border)_0_8px,transparent_8px_16px)] md:left-[30px]" />
        <motion.div className="absolute left-[2px] z-10 md:left-[8px]" style={{ top }}>
          <Dino height={48} state="run" />
        </motion.div>
        {phases.map((ph, i) => (
          <li key={ph.key} className="relative">
            <span className="absolute -left-14 top-5 z-20 grid h-11 w-11 place-items-center border-[3px] border-[var(--border)] bg-surface font-mono text-lg font-bold md:-left-20 md:h-14 md:w-14 md:text-2xl">
              {i + 1}
            </span>
            <Reveal delay={0.05}>
              <div className="px-card px-card-hover p-6">
                <div className="flex items-center gap-3 font-pixel text-2xl font-bold md:text-3xl">
                  <span aria-hidden>{ph.icon}</span> {ph.title}
                </div>
                <p className="mt-2 text-muted">{ph.desc}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
