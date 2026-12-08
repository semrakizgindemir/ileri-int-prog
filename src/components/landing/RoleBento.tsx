"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { PointerEvent } from "react";
import { roles } from "@/lib/landing-data";
import Reveal from "./Reveal";

const tones = { accent: "text-accent", "accent-2": "text-accent-2", "accent-3": "text-accent-3" } as const;

function TiltCard({ title, desc, tone }: { title: string; desc: string; tone: keyof typeof tones }) {
  const mx = useMotionValue(0), my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 200, damping: 18 });

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const leave = () => { mx.set(0); my.set(0); };

  return (
    <motion.div
      onPointerMove={move} onPointerLeave={leave}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className="h-full rounded-2xl border border-line bg-gradient-to-br from-surface to-surface-2 p-7"
    >
      <div className={`font-mono text-xs tracking-widest ${tones[tone]}`}>ROL</div>
      <div className="mt-2 text-2xl font-bold">{title}</div>
      <p className="mt-3 text-muted">{desc}</p>
    </motion.div>
  );
}

export default function RoleBento() {
  return (
    <section id="roller" className="mx-auto max-w-6xl px-6 py-24">
      <Reveal>
        <p className="font-mono text-xs tracking-widest text-accent-2">{"// KARAKTER SEÇ"}</p>
        <h2 className="mt-3 text-4xl font-bold md:text-5xl">Her rolün kendi paneli var.</h2>
      </Reveal>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {roles.map((r, i) => (
          <Reveal key={r.title} delay={i * 0.08} className={r.span}>
            <TiltCard title={r.title} desc={r.desc} tone={r.tone} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
