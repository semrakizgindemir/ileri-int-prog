"use client";

import { useEffect, useRef } from "react";
import { reducedMotion } from "@/lib/pixel/env";
import { scenePal } from "@/lib/pixel/palette";
import { Stage, T_BREAK, T_END } from "@/lib/pixel/intro";

// Tam sayfa yüklemesinde bir kez; istemci tarafı gezinmede tekrar oynamaz (HeroStage ile aynı kural).
let played = false;

/** Landing dışındaki herkese açık sayfalar için açılış: aynı cam-ekran sahnesi, dino köşeye iner. Oyun yok. */
export default function PageIntro({ palette }: { palette?: string }) {
  const fx = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const skipBtn = useRef<HTMLButtonElement>(null);
  const skip = useRef<() => void>(() => {});

  useEffect(() => {
    const cv = fx.current, ctx = cv?.getContext("2d"), cov = cover.current;
    const root = document.documentElement;
    if (!cv || !ctx || !cov) return;
    if (reducedMotion() || played || root.dataset.intro === "skip") { cov.style.display = "none"; cv.style.display = "none"; played = true; return; }

    const d = Math.min(window.devicePixelRatio || 1, 2);
    const stage = new Stage(window.innerWidth, window.innerHeight, d, scenePal(palette));
    const size = () => { stage.resize(window.innerWidth, window.innerHeight, d, scenePal(palette)); cv.width = stage.W * d; cv.height = stage.H * d; cv.style.width = `${stage.W}px`; cv.style.height = `${stage.H}px`; };
    size();
    let t = 0, raf = 0, done = false, first = true, last = performance.now();
    document.body.style.overflow = "hidden"; window.scrollTo(0, 0);
    const finish = () => {
      if (done) return; done = true; played = true; cancelAnimationFrame(raf);
      cv.style.display = "none"; cov.style.display = "none"; if (skipBtn.current) skipBtn.current.hidden = true;
      document.body.style.overflow = ""; root.dataset.intro = "skip";
      window.removeEventListener("keydown", onKey); window.removeEventListener("resize", size);
    };
    skip.current = finish;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", onKey); window.addEventListener("resize", size);
    const player = () => ({ cx: 56, feetY: 96, u: 2 });
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      t = Math.min(T_END, t + dt);
      stage.render(ctx, t, player());
      if (first) { first = false; cov.style.display = "none"; }
      if (skipBtn.current) skipBtn.current.hidden = t < 1 || t >= T_BREAK + 1;
      if (t >= T_BREAK + 1.2) { finish(); return; }
      raf = requestAnimationFrame(tick);
    };
    (document.fonts?.ready ?? Promise.resolve()).then(() => { if (!done) { last = performance.now(); raf = requestAnimationFrame(tick); } });
    return () => { done = true; cancelAnimationFrame(raf); document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); window.removeEventListener("resize", size); };
  }, [palette]);

  return (
    <>
      <div ref={cover} className="intro-cover" aria-hidden="true" />
      <canvas ref={fx} className="intro-fx" aria-hidden="true" onClick={() => skip.current()} />
      <button ref={skipBtn} type="button" hidden className="intro-skip px-btn bg-surface px-3 py-1.5 text-sm" onClick={() => skip.current()}>Atla ▸ (Esc)</button>
    </>
  );
}
