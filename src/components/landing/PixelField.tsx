"use client";

import { useEffect, useRef } from "react";

type Px = { x: number; y: number; s: number; vy: number; c: number; a: number };

/** Fareye tepki veren yüzen piksel parçacıkları. Hareketi azaltma tercihine saygı duyar. */
export default function PixelField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors = ["--accent", "--accent-2", "--accent-3"];
    let w = 0, h = 0, raf = 0;
    const mouse = { x: -999, y: -999 };
    let pxs: Px[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(90, Math.floor((w * h) / 14000));
      pxs = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        s: [4, 6, 8][Math.floor(Math.random() * 3)]!,
        vy: 0.15 + Math.random() * 0.5,
        c: Math.floor(Math.random() * colors.length),
        a: 0.25 + Math.random() * 0.6,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const style = getComputedStyle(document.documentElement);
      for (const p of pxs) {
        if (!reduce) {
          p.y -= p.vy;
          if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < 120 * 120) { // fareden uzaklaş
            const d = Math.sqrt(d2) || 1;
            p.x += (dx / d) * 2.2; p.y += (dy / d) * 2.2;
          }
        }
        ctx.globalAlpha = p.a;
        ctx.fillStyle = style.getPropertyValue(colors[p.c]!).trim();
        ctx.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, p.s, p.s);
      }
      ctx.globalAlpha = 1;
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    };

    resize(); draw();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}
