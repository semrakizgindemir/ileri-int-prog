"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { currentPal, onPaletteChange, reducedMotion, safeLS } from "@/lib/pixel/env";
import { treeSet } from "@/lib/pixel/draw";
import { Stage, HAND, T_BREAK, T_END } from "@/lib/pixel/intro";
import { RunnerGame } from "@/lib/pixel/runner";
import { buildBg, drawRunner } from "@/lib/pixel/render";
import { pad5 } from "@/lib/pixel/util";

// Tam sayfa yüklemesinde bir kez oynar; istemci tarafı gezinmede (Link) tekrar oynamaz.
let introPlayed = false;

/**
 * Hero = oynanabilir sahne. Açılışta cam ekran kırılır, dev dinozor oyuncu boyutuna iner;
 * sonra Chrome-dino tarzı koşu başlar (yalnızca bu bölümde). children sunucuda üretilen hero metnidir.
 */
export default function HeroStage({ children }: { children: ReactNode }) {
  const hero = useRef<HTMLElement>(null);
  const game = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const hi = useRef<HTMLSpanElement>(null);
  const sc = useRef<HTMLSpanElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const pauseBtn = useRef<HTMLButtonElement>(null);
  const skipBtn = useRef<HTMLButtonElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const skipFn = useRef<() => void>(() => {});
  const togglePause = useRef<() => void>(() => {});

  useEffect(() => {
    const el = hero.current, gcv = game.current, fcv = fx.current;
    const gctx = gcv?.getContext("2d"), fctx = fcv?.getContext("2d");
    if (!el || !gcv || !fcv || !gctx || !fctx) return;

    const reduce = reducedMotion();
    const root = document.documentElement;
    const doIntro = !reduce && !introPlayed && root.dataset.intro !== "skip";
    let pal = currentPal();
    let d = 1, bg: HTMLCanvasElement | null = null;
    let raf = 0, last = 0, inView = true, keysOk = true, introRaf = 0;
    let paused = false, shownScore = -1, stopped = false;
    let t = 0, introActive = false;

    const g = new RunnerGame(Number(safeLS.get("baun-hi") ?? 0) || 0, {
      onDie: (_s, isHi) => { if (isHi) safeLS.set("baun-hi", String(g.hi)); showOver(true); },
      onMilestone: () => { sc.current?.classList.remove("flash"); void sc.current?.offsetWidth; sc.current?.classList.add("flash"); },
    });
    const stage = new Stage(window.innerWidth, window.innerHeight, 1, pal);

    const showOver = (v: boolean) => { if (over.current) over.current.hidden = !v; };
    const syncOverlays = () => {
      if (hint.current) hint.current.hidden = !((g.mode === "demo" || g.mode === "idle") && !g.hold);
      showOver(g.mode === "over");
    };
    const hud = () => {
      const s = Math.floor(g.score);
      if (s !== shownScore || !hi.current?.textContent) {
        shownScore = s;
        if (hi.current) hi.current.textContent = "HI " + pad5(g.hi);
        if (sc.current) sc.current.textContent = pad5(s);
      }
    };
    const draw = () => { drawRunner(gctx, g, pal, bg, d); hud(); };

    const layout = () => {
      const r = el.getBoundingClientRect();
      d = Math.min(window.devicePixelRatio || 1, 2);
      g.layout(r.width, r.height);
      gcv.width = g.W * d; gcv.height = g.H * d;
      g.trees = treeSet(pal);
      bg = buildBg(g.W, g.H, g.hz, d, pal);
      const top = (px: number) => `${Math.round(g.gy + g.u * px)}px`;
      if (hi.current?.parentElement) hi.current.parentElement.style.top = top(4);
      if (hint.current) hint.current.style.top = top(8);
      if (over.current) over.current.style.top = `${Math.round(g.gy - g.u * 22)}px`;
      const W = window.innerWidth, H = window.innerHeight;
      fcv.width = W * d; fcv.height = H * d; fcv.style.width = `${W}px`; fcv.style.height = `${H}px`;
      stage.resize(W, H, d, pal);
      draw();
      if (introActive) renderIntro();
    };

    const shouldRun = () => (g.mode === "demo" || g.mode === "play") && !paused && inView && !document.hidden && !stopped;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.update(dt); draw();
      raf = shouldRun() ? requestAnimationFrame(frame) : 0;
    };
    const ensureLoop = () => { if (raf || !shouldRun()) return; last = performance.now(); raf = requestAnimationFrame(frame); };
    const stopLoop = () => { cancelAnimationFrame(raf); raf = 0; };

    const player = () => { const r = el.getBoundingClientRect(); return { cx: g.px + r.left, feetY: g.gy + r.top, u: g.u }; };
    const renderIntro = () => stage.render(fctx, t, player());

    const finishIntro = () => {
      if (!introActive) return;
      introActive = false; introPlayed = true;
      cancelAnimationFrame(introRaf);
      fcv.style.display = "none";
      if (skipBtn.current) skipBtn.current.hidden = true;
      document.body.style.overflow = "";
      root.dataset.intro = "skip";
      el.dataset.revealed = "true";
      g.hold = false;
      if (g.mode === "off") { g.reset(Date.now() & 0xffff); g.setMode("demo"); }
      syncOverlays(); draw(); ensureLoop();
    };
    skipFn.current = finishIntro;

    const startGame = () => { g.reset(Date.now() & 0xffff); g.setMode(reduce ? "idle" : "demo"); syncOverlays(); draw(); ensureLoop(); };

    if (doIntro) {
      introActive = true; el.dataset.revealed = "false";
      document.body.style.overflow = "hidden";
      window.scrollTo(0, 0);
      g.hold = true; layout();
      let started = false, lastT = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
        const prev = t; t = Math.min(T_END, t + dt);
        if (!started && prev < T_BREAK && t >= T_BREAK) { started = true; startGame(); el.dataset.revealed = "true"; }
        if (prev < T_BREAK + HAND && t >= T_BREAK + HAND) { g.hold = false; syncOverlays(); }
        if (skipBtn.current) skipBtn.current.hidden = t < 1 || t >= T_END;
        if (t >= T_END) { finishIntro(); return; }
        renderIntro();
        if (cover.current) cover.current.style.display = "none"; // ilk sahne karesi çizildi
        introRaf = requestAnimationFrame(tick);
      };
      (document.fonts?.ready ?? Promise.resolve()).then(() => { if (introActive) { lastT = performance.now(); introRaf = requestAnimationFrame(tick); } });
    } else {
      fcv.style.display = "none"; if (cover.current) cover.current.style.display = "none"; el.dataset.revealed = "true"; g.hold = false;
      layout(); startGame();
    }
    if (!doIntro) introPlayed = true;

    const ro = new ResizeObserver(() => layout());
    ro.observe(el);
    const offPal = onPaletteChange(() => { pal = currentPal(); layout(); });
    const io = new IntersectionObserver((es) => es.forEach((e) => { inView = e.isIntersecting; keysOk = e.intersectionRatio >= 0.5; if (inView) ensureLoop(); else stopLoop(); }), { threshold: [0, 0.5] });
    io.observe(el);
    const onVis = () => { if (document.hidden) stopLoop(); else ensureLoop(); };
    document.addEventListener("visibilitychange", onVis);

    const press = () => { if (g.press(performance.now(), Date.now() & 0xffff)) { syncOverlays(); ensureLoop(); if (g.mode === "idle") draw(); } };
    togglePause.current = () => {
      paused = !paused; g.paused = paused;
      if (pauseBtn.current) { pauseBtn.current.setAttribute("aria-pressed", String(paused)); pauseBtn.current.textContent = paused ? "Oyun: duraklatıldı" : "Oyun: açık"; }
      if (paused) stopLoop(); else ensureLoop();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && introActive) { finishIntro(); return; }
      const isJump = e.code === "Space" || e.key === "ArrowUp", isDown = e.key === "ArrowDown";
      if (!isJump && !isDown) return;
      if ((e.target as Element | null)?.closest?.("input,textarea,select,button,a,[contenteditable]")) return;
      if (!keysOk || paused || introActive || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (isDown) { g.down = true; return; }
      if (!e.repeat) press();
    };
    const onKeyUp = (e: KeyboardEvent) => { if (e.key === "ArrowDown") g.down = false; };
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKeyUp);

    let ptr: { x: number; y: number; t: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a,button")) return;
      if (e.pointerType === "mouse") { press(); return; }
      ptr = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onUp = (e: PointerEvent) => {
      if (!ptr) return; const p = ptr; ptr = null;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10 && performance.now() - p.t < 400) press();
    };
    const onCancel = () => { ptr = null; };
    el.addEventListener("pointerdown", onDown); el.addEventListener("pointerup", onUp); el.addEventListener("pointercancel", onCancel);

    return () => {
      stopped = true; introActive = false;
      cancelAnimationFrame(raf); cancelAnimationFrame(introRaf);
      ro.disconnect(); io.disconnect(); offPal();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp);
      el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointerup", onUp); el.removeEventListener("pointercancel", onCancel);
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <>
      <section ref={hero} id="hero" data-revealed="false" className="hero" aria-label="Giriş">
        <canvas ref={game} className="hero-game" aria-hidden="true" />
        <p className="sr-only">Bu bölümdeki dinozor koşusu dekoratif bir mini oyundur. Boşluk veya yukarı ok ile zıplanır; sağ alttaki düğmeyle durdurulabilir.</p>
        <div className="hero-copy">{children}</div>
        <div className="hero-hud" aria-hidden="true"><span ref={hi} /><span ref={sc} /></div>
        <div ref={over} className="hero-over" aria-hidden="true" hidden><b>GAME OVER</b><span>⟲ Boşluk / dokun ile yeniden başla</span></div>
        <div ref={hint} className="hero-hint" aria-hidden="true" hidden>BOŞLUK · ↑ · DOKUN → ZIPLA</div>
        <button ref={pauseBtn} type="button" className="hero-pause" aria-pressed="false" onClick={() => togglePause.current()}>Oyun: açık</button>
      </section>
      <div ref={cover} className="intro-cover" aria-hidden="true" />
      <canvas ref={fx} className="intro-fx" aria-hidden="true" onClick={() => skipFn.current()} />
      <button ref={skipBtn} type="button" hidden className="intro-skip px-btn bg-surface px-3 py-1.5 text-sm" onClick={() => skipFn.current()}>Atla ▸ (Esc)</button>
    </>
  );
}
