"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { currentPal, onPaletteChange, reducedMotion } from "@/lib/pixel/env";
import { PixelScene, spread } from "@/lib/pixel/scene";

export type StripFlag = { label: string; on: boolean };
export type StripBoat = { label: string; waiting: boolean; href?: string };
type Props = {
  /** Sahnenin havası: süreç aşamasının sırası (0–5). */
  weather: number;
  /** Ekran okuyucuya sahnenin ne anlattığını söyler. */
  label: string;
} & ({ flags: StripFlag[]; boats?: undefined; at?: number } | { boats: StripBoat[]; flags?: undefined });

/**
 * "Şimdi" ekranının sahnesi. Bayraklar: biten her işte biri yanar, dinozor son bitenin yanına koşar.
 * Takımlar: gündüz tekne, gece rüzgâr gülü. Yardım bekleyenin yelkeni iner, gülü durur. Veri değişince sahne canlı geçer.
 */
export default function SceneStrip(p: Props) {
  const cv = useRef<HTMLCanvasElement>(null), scene = useRef<PixelScene | null>(null), wake = useRef(() => {});
  const items = p.flags ?? p.boats, xs = p.flags ? spread(items.length, 0.22, 0.9) : spread(items.length, 0.15, 0.9);
  const done = p.flags ? (p.at ?? p.flags.filter((f) => f.on).length - 1) : -1;
  const goal = p.flags ? (done >= 0 ? xs[done]! - 0.045 : 0.06) : 0.045;
  const key = JSON.stringify([p.weather, items, goal]);

  useEffect(() => {
    const c = cv.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const s = new PixelScene(c, ctx, currentPal(c), 3, 0.77, reducedMotion());
    scene.current = s;
    let raf = 0, last = 0, seen = true;
    const frame = (now: number) => {
      if (now - last >= 30) { s.render(Math.min(0.05, (now - last) / 1000)); last = now; } // saniyede en çok ~30 kare yeter
      raf = seen && !document.hidden && !s.still ? requestAnimationFrame(frame) : 0;
    };
    const start = () => { if (raf) return; last = performance.now() - 33; if (s.still) s.render(0); else raf = requestAnimationFrame(frame); };
    wake.current = start;
    const io = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; if (seen) start(); });
    const ro = new ResizeObserver(() => { if (!raf) s.render(0); });
    const hop = () => { s.hop(); start(); };
    const off = onPaletteChange(() => { s.setPal(currentPal(c)); if (!raf) s.render(0); });
    io.observe(c); ro.observe(c); document.addEventListener("visibilitychange", start); c.addEventListener("click", hop);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); off(); document.removeEventListener("visibilitychange", start); c.removeEventListener("click", hop); scene.current = null; };
  }, []);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    const first = s.time === 0;
    if (p.flags) {
      s.flags = p.flags.map((f, i) => ({ x: xs[i]!, on: f.on }));
      s.trees = xs.slice(1).map((x, i) => (x + xs[i]!) / 2);
    } else s.boats = p.boats.map((b, i) => ({ x: xs[i]!, waiting: b.waiting }));
    s.setWeather(p.weather);
    s.walkTo(goal, first);
    if (!first) s.hop();
    wake.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` bütün girdilerin özetidir
  }, [key]);

  const wide = items.length <= 6;
  return (
    <div className="strip">
      <canvas ref={cv} role="img" aria-label={p.label} />
      {wide && (
        <div className="strip-names" aria-hidden={p.flags ? true : undefined}>
          {items.map((it, i) => {
            const style = { left: `${xs[i]! * 100}%`, maxWidth: `${Math.min(92 / items.length, 200 * Math.min(xs[i]!, 1 - xs[i]!) - 1)}%` }; // kenardaki ad dışarı taşmasın
            return "waiting" in it && it.href
              ? <Link key={i} href={it.href} style={style} data-alarm={it.waiting} title={it.label}><b>{it.label}</b></Link>
              : <span key={i} style={style}><b>{it.label}</b></span>;
          })}
        </div>
      )}
    </div>
  );
}
