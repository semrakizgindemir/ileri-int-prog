"use client";

import { useEffect, useRef } from "react";
import { pineRidge } from "@/lib/pixel/draw";
import { cssVar, onPaletteChange } from "@/lib/pixel/env";

/** Bölümler arası çam tepesi silueti (kutu kenarı yerine). color = dolgu token'ı (--bg, --surface …). */
export default function Ridge({ color, seed = 40 }: { color: "bg" | "surface"; seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, c = cv?.getContext("2d");
    if (!cv || !c) return;
    const draw = () => {
      const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = r.width * d; cv.height = r.height * d; c.setTransform(d, 0, 0, d, 0, 0);
      pineRidge(c, r.width, r.height, r.height * 0.95, cssVar(cv, `--${color}`, "#0b1220"), seed, Math.max(10, r.width / 60), 0);
    };
    draw();
    const ro = new ResizeObserver(draw); ro.observe(cv);
    const off = onPaletteChange(draw);
    return () => { ro.disconnect(); off(); };
  }, [color, seed]);
  return <canvas ref={ref} className="ridge" aria-hidden="true" />;
}
