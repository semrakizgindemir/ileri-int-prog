"use client";

import { useEffect, useRef } from "react";
import Dino from "@/components/dino/Dino";

type Block = { cx: number; px: number; py: number; c: string; delay: number; broken: boolean; vx: number; vy: number; rot: number; vr: number };

const NAVY = ["#17305a", "#1d3a62", "#22476f", "#2a5580"];
const TEAL = ["#3f8f7a", "#4a9a85", "#6fae9f", "#75b3a5"];

/**
 * Açılış: sayfa piksel bir duvarla kapalıdır; dinozor soldan koşup duvarı parçalayarak siteyi açar.
 * Oturumda bir kez oynar, "Atla" ile ya da Esc ile geçilir, hareket azaltmada hiç oynamaz.
 */
export default function IntroSmash() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dino = useRef<HTMLDivElement>(null);
  const skip = useRef<() => void>(() => {});

  useEffect(() => {
    const el = root.current, cv = canvas.current, dn = dino.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !dn || !ctx || document.documentElement.dataset.intro === "skip") return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth, vh = window.innerHeight;
    cv.width = vw * dpr; cv.height = vh * dpr;
    ctx.scale(dpr, dpr);

    const s = vw < 640 ? 32 : 48;
    const groundY = Math.round(vh * 0.64);
    const dh = Math.min(Math.max(vh * 0.26, 120), 220);
    const dw = (dh * 24) / 27;
    dn.style.height = `${dh}px`;
    dn.style.top = `${groundY - dh + (dh * 2) / 27}px`;

    const blocks: Block[] = [];
    for (let r = 0; r < Math.ceil(vh / s); r++) {
      for (let c = 0; c < Math.ceil(vw / s); c++) {
        const y = r * s;
        const pal = y + s / 2 < groundY ? NAVY : TEAL;
        blocks.push({
          cx: c * s + s / 2, px: c * s, py: y, c: pal[Math.floor(Math.random() * pal.length)]!,
          delay: Math.random() * 70, broken: false, vx: 0, vy: 0, rot: 0, vr: 0,
        });
      }
    }

    document.body.style.overflow = "hidden";
    let raf = 0, done = false, first = true;
    const start = performance.now();
    let last = start;
    const TOTAL = 3200;

    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      try { sessionStorage.setItem("intro", "1"); } catch {}
      document.documentElement.dataset.intro = "skip";
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", onKey);
    skip.current = finish;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      const p = Math.min((now - start) / TOTAL, 1);
      const eased = p * p * 0.65 + p * 0.35; // hızlanarak koşar
      const x = -dw + (vw + dw * 1.8) * eased;
      const bob = -Math.abs(Math.sin(now / 85)) * 7;
      dn.style.transform = `translate3d(${x}px,${bob}px,0)`;

      const front = x + dw * 0.85;
      ctx.clearRect(0, 0, vw, vh);
      let alive = 0;
      for (const b of blocks) {
        if (!b.broken && front > b.cx + b.delay) {
          b.broken = true;
          const near = 1 - Math.min(Math.abs(b.py + s / 2 - groundY) / vh, 1);
          b.vx = 2 + Math.random() * 6 + eased * 9;
          b.vy = -(3 + Math.random() * 7 + near * 13);
          b.vr = (Math.random() - 0.5) * 0.5;
        }
        if (b.broken) {
          b.vy += 0.6 * dt; b.px += b.vx * dt; b.py += b.vy * dt; b.rot += b.vr * dt;
          if (b.py > vh + s) continue;
          ctx.save();
          ctx.translate(b.px + s / 2, b.py + s / 2);
          ctx.rotate(b.rot);
          ctx.fillStyle = b.c;
          ctx.fillRect(-s / 2, -s / 2, s - 1, s - 1);
          ctx.restore();
        } else {
          ctx.fillStyle = b.c;
          ctx.fillRect(b.px, b.py, s - 1, s - 1);
        }
        alive++;
      }
      if (first) { first = false; el.style.background = "transparent"; } // ilk kare çizildi, düz örtüyü kaldır
      if (alive === 0 || now - start > 7000) finish();
      else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => { done = true; cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, []);

  return (
    <div ref={root} className="intro fixed inset-0 z-[100]" role="presentation">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <div ref={dino} className="absolute left-0 will-change-transform" style={{ transform: "translateX(-300px)" }}>
        <Dino height={160} state="run" style={{ height: "100%", width: "auto" }} />
      </div>
      <button
        onClick={() => skip.current()}
        className="px-btn absolute right-5 top-5 bg-surface px-4 py-2 text-sm text-fg"
      >
        Atla ›
      </button>
    </div>
  );
}
