"use client";

import ModeToggle from "@/components/ui/ModeToggle";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { drawDino, SIDE_TOTAL, SIDE_W } from "@/lib/pixel/draw";
import { currentPal, onPaletteChange, reducedMotion } from "@/lib/pixel/env";
import { clamp } from "@/lib/pixel/util";

const U = 2;

/** Üst gezinme çubuğu. Alt çizgisi okuma ilerlemesidir; mini dino kaydırdıkça koşar, durunca bekler. */
export default function LandingNav({ userName }: { userName?: string | null }) {
  const rail = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const r = rail.current, c = cv.current, ctx = c?.getContext("2d");
    if (!r || !c || !ctx) return;
    const reduce = reducedMotion();
    c.width = SIDE_W * U + 4; c.height = SIDE_TOTAL * U + 6;
    let timer = 0, raf = 0, running = false, t0 = performance.now();
    const paint = (running: boolean, now: number) => {
      ctx.clearRect(0, 0, c.width, c.height);
      drawDino(ctx, { cx: c.width / 2, feetY: c.height - 3, u: U, pal: currentPal(), step: running ? ((now - t0) / 1000) * 6 : 0, bob: running ? 0.5 : 0 });
    };
    const loop = (now: number) => { paint(true, now); raf = running ? requestAnimationFrame(loop) : 0; };
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      r.style.setProperty("--p", (max > 0 ? clamp(window.scrollY / max) : 0).toFixed(4));
      if (reduce) return;
      if (!running) { running = true; t0 = performance.now(); raf = requestAnimationFrame(loop); }
      clearTimeout(timer);
      timer = window.setTimeout(() => { running = false; paint(false, 0); }, 160);
    };
    paint(false, 0); onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const off = onPaletteChange(() => paint(false, 0));
    return () => { window.removeEventListener("scroll", onScroll); off(); clearTimeout(timer); cancelAnimationFrame(raf); };
  }, []);

  return (
    <header className="landing-nav">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6" aria-label="Ana gezinme">
        <a href="#hero" className="flex items-center gap-2 font-block text-xs tracking-wide sm:text-sm">
          <span className="grid h-8 w-8 place-items-center border-2 border-[var(--border)] bg-accent text-on-accent">▶</span>
          <span className="max-sm:hidden">BAÜN<span className="text-accent">/JAM</span></span>
        </a>
        <div className="hidden gap-7 font-pixel text-lg md:flex">
          <a className="hover:text-accent" href="#surec">Süreç</a>
          <a className="hover:text-accent" href="#roller">Roller</a>
          <Link className="hover:text-accent" href="/arsiv">Arşiv</Link>
        </div>
        <div className="flex items-center gap-3">
          <ModeToggle className="px-btn bg-surface p-2" />
          {userName ? (
            <Link href="/panel" className="px-btn bg-accent px-4 py-1.5 text-sm text-on-accent">Panel ({userName.split(" ")[0]}) →</Link>
          ) : (
            <Link href="/giris" className="px-btn bg-surface px-4 py-1.5 text-sm">Giriş</Link>
          )}
        </div>
      </nav>
      <div ref={rail} className="nav-rail" aria-hidden="true"><i /><canvas ref={cv} /></div>
    </header>
  );
}
