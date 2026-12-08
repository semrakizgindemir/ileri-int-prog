"use client";

import { useEffect, useRef } from "react";
import Dino from "@/components/dino/Dino";
import Cactus from "@/components/dino/Cactus";
import { groundDots, skyline } from "@/lib/skyline";

const FAR = skyline(11, 80, 200);
const MID = skyline(23, 50, 150);
const NEAR = skyline(37, 20, 70);
const DOTS = groundDots();

function Layer({ src, color, h, speed, tile = 960, bottom = 0 }: { src: string; color: string; h: number; speed: number; tile?: number; bottom?: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 overflow-hidden" style={{ bottom, height: h }} aria-hidden>
      <div
        className="scroll-x h-full"
        style={{
          ["--tile" as string]: `${tile}px`,
          width: `calc(100% + ${tile}px)`,
          background: color,
          WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")`,
          WebkitMaskRepeat: "repeat-x", maskRepeat: "repeat-x",
          WebkitMaskSize: `${tile}px 100%`, maskSize: `${tile}px 100%`,
          WebkitMaskPosition: "left bottom", maskPosition: "left bottom",
          animationDuration: `${tile / speed}s`,
        }}
      />
    </div>
  );
}

const GROUND_H = 64, DINO_H = 96, SPEED = 300, G = 2400, V0 = 820;

/** Hero'nun alt şeridi: paralaks şehir, kayan zemin, koşan dinozor ve kaktüsler. Tıkla / Enter ile zıplat. */
export default function RunnerStrip() {
  const wrap = useRef<HTMLDivElement>(null);
  const dino = useRef<HTMLDivElement>(null);
  const cactus = useRef<HTMLDivElement>(null);
  const score = useRef<HTMLSpanElement>(null);
  const jump = useRef<() => void>(() => {});

  useEffect(() => {
    const w = wrap.current, d = dino.current, c = cactus.current, sc = score.current;
    if (!w || !d || !c || !sc) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dinoW = (DINO_H * 24) / 27;
    let W = w.clientWidth;
    let dinoX = Math.max(24, W * 0.16);
    let cx = W + 60, y = 0, vy = 0, dist = 0, visible = true, raf = 0, last = performance.now();
    d.style.left = `${dinoX}px`;

    const doJump = () => { if (y === 0 && !reduce) { vy = V0; d.firstElementChild?.setAttribute("data-state", "jump"); } };
    jump.current = doJump;

    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible) last = performance.now(); });
    io.observe(w);
    const onResize = () => { W = w.clientWidth; dinoX = Math.max(24, W * 0.16); d.style.left = `${dinoX}px`; };
    window.addEventListener("resize", onResize);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || reduce) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      cx -= SPEED * dt;
      if (cx < -80) cx = W + 80 + Math.random() * 360;
      // Kaktüs yaklaşınca otomatik zıpla
      if (y === 0 && cx > dinoX && cx - (dinoX + dinoW * 0.8) < 105) doJump();
      if (vy !== 0 || y > 0) {
        vy -= G * dt; y += vy * dt;
        if (y <= 0) { y = 0; vy = 0; d.firstElementChild?.setAttribute("data-state", "run"); }
      }
      dist += SPEED * dt * 0.04;
      d.style.transform = `translateY(${-y}px)`;
      c.style.transform = `translateX(${cx}px)`;
      sc.textContent = String(Math.floor(dist)).padStart(5, "0");
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("resize", onResize); };
  }, []);

  return (
    <div
      ref={wrap}
      role="button"
      tabIndex={0}
      aria-label="Dinozoru zıplat"
      onClick={() => jump.current()}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jump.current(); } }}
      className="absolute inset-x-0 bottom-0 h-[300px] cursor-pointer select-none overflow-hidden"
    >
      <Layer src={FAR} color="var(--sky-far)" h={230} speed={10} bottom={GROUND_H - 6} />
      <Layer src={MID} color="var(--sky-mid)" h={170} speed={28} bottom={GROUND_H - 6} />
      <Layer src={NEAR} color="var(--sky-near)" h={90} speed={70} bottom={GROUND_H - 6} />

      <div className="absolute inset-x-0 bottom-0 overflow-hidden border-t-[3px] border-[var(--border)]" style={{ height: GROUND_H, background: "var(--ground)" }}>
        <div className="scroll-x h-full" style={{ ["--tile" as string]: "480px", width: "calc(100% + 480px)", backgroundImage: `url("${DOTS}")`, backgroundRepeat: "repeat-x", animationDuration: `${480 / SPEED}s` }} />
      </div>

      <div ref={cactus} className="absolute left-0 will-change-transform" style={{ bottom: GROUND_H - 2 }}>
        <Cactus height={72} />
      </div>
      <div ref={dino} className="absolute will-change-transform" style={{ bottom: GROUND_H - 8 }}>
        <Dino height={DINO_H} state="run" />
      </div>

      <div className="absolute right-4 top-3 font-pixel text-sm tracking-widest">
        <span className="rounded bg-band/80 px-2 py-1 text-on-band">HI <span ref={score}>00000</span></span>
      </div>
    </div>
  );
}
