"use client";

import { useEffect, useRef } from "react";
import { treeSet } from "@/lib/pixel/draw";
import { currentPal, reducedMotion } from "@/lib/pixel/env";
import { buildBg, drawRunner } from "@/lib/pixel/render";
import { RunnerGame } from "@/lib/pixel/runner";

/** Giriş ekranlarının arka planı: landing'deki sahne, kendi kendine koşan dinozorla. Oynanmaz, yalnızca görseldir. */
export default function Scene() {
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = cv.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const still = reducedMotion(), pal = currentPal();
    const game = new RunnerGame();
    let bg: HTMLCanvasElement | null = null, d = 1, raf = 0, last = performance.now();
    const layout = () => {
      const r = c.getBoundingClientRect();
      if (!r.width) return;
      d = Math.min(window.devicePixelRatio || 1, 2);
      game.layout(r.width, r.height);
      c.width = game.W * d; c.height = game.H * d;
      game.trees = treeSet(pal);
      game.reset(5);
      game.hold = false;
      game.setMode(still ? "idle" : "demo");
      bg = buildBg(game.W, game.H, game.hz, d, pal);
      drawRunner(ctx, game, pal, bg, d);
    };
    const frame = (now: number) => {
      game.update(Math.min(0.05, (now - last) / 1000));
      last = now;
      drawRunner(ctx, game, pal, bg, d);
      raf = requestAnimationFrame(frame);
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(c);
    if (!still) raf = requestAnimationFrame(frame);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={cv} aria-hidden="true" className="scene" />;
}
