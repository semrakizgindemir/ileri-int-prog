"use client";

import { useEffect, useRef } from "react";
import { currentPal, onPaletteChange, reducedMotion } from "@/lib/pixel/env";
import { RunnerView } from "@/lib/pixel/render";
import { RunnerGame } from "@/lib/pixel/runner";
import { PixelScene } from "@/lib/pixel/scene";
import { elapsed } from "@/lib/pixel/util";

/** Giriş ekranlarının arka planı: ana sayfadaki manzara, kendi kendine koşan dinozorla. Oynanmaz, yalnızca görseldir. */
export default function Scene() {
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = cv.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const still = reducedMotion();
    let pal = currentPal(), raf = 0, last = performance.now();
    const scene = new PixelScene(c, ctx, pal, pal.day ? 1 : 0, 0.84, still), game = new RunnerGame(), view = new RunnerView(ctx, scene, game);
    view.layout(pal); game.reset(5); game.hold = false; game.setMode(still ? "idle" : "demo");
    const frame = (now: number) => {
      view.frame(Math.min(0.05, elapsed(now, last)), pal);
      last = now;
      raf = requestAnimationFrame(frame);
    };
    const redraw = () => view.frame(0, pal);
    redraw();
    const ro = new ResizeObserver(redraw);
    ro.observe(c);
    const off = onPaletteChange(() => { pal = currentPal(); scene.setPal(pal); scene.setWeather(pal.day ? 1 : 0); view.layout(pal); redraw(); });
    if (!still) raf = requestAnimationFrame(frame);
    return () => { off(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={cv} aria-hidden="true" className="scene" />;
}
