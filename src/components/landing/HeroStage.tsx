"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { STOPS } from "@/lib/landing-data";
import { currentPal, onPaletteChange, reducedMotion, safeLS } from "@/lib/pixel/env";
import { HAND, Stage, T_BREAK } from "@/lib/pixel/intro";
import { RunnerView } from "@/lib/pixel/render";
import { RunnerGame } from "@/lib/pixel/runner";
import { PixelScene } from "@/lib/pixel/scene";
import { elapsed, pad5 } from "@/lib/pixel/util";

/** Üst bardaki "Açılışı oynat" düğmesi bu olayı yollar. */
export const INTRO_EVENT = "baun:intro";

const XS = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];
const TREES = XS.slice(1).map((x, i) => (x + XS[i]!) / 2);
const INTRO_END = T_BREAK + HAND + 0.5;
// Tam sayfa yüklemesinde bir kez oynar; istemci tarafı gezinmede (Link) tekrar oynamaz.
let introPlayed = false;

type Engine = { go: (i: number) => void; play: (on: boolean) => void; pause: (on: boolean) => void; skip: () => void };

/**
 * Ana sayfa sahnesi: dinozor kendi kendine koşar ve engellerin üstünden atlar. Boşluk ya da dokunma kontrolü
 * ziyaretçiye verir. Altı durak süreci anlatır: birine basılınca dinozor oraya yürür ve hava değişir. Açılışta cam ekran kırılır, dev dinozor küçülüp sahnedeki yerine iner.
 */
export default function HeroStage({ phase, dates, action }: {
  /** Etkinliğin gerçekte bulunduğu aşama; sahne burada açılır. */
  phase: number;
  /** Durakların veritabanından gelen tarih cümleleri. */
  dates: ReadonlyArray<string | null>;
  action: { href: string; label: string } | null;
}) {
  const hero = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null), fx = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLDivElement>(null), skipBtn = useRef<HTMLButtonElement>(null), score = useRef<HTMLSpanElement>(null);
  const engine = useRef<Engine | null>(null);
  const [stop, setStop] = useState(phase);
  const [playing, setPlaying] = useState(false);
  const [over, setOver] = useState(false);
  const [paused, setPaused] = useState(false);
  /** Bir durağa basıldı mı: basılana kadar sıradaki durak kıpırdayıp kendini gösterir. */
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const el = hero.current, c = cv.current, f = fx.current, ctx = c?.getContext("2d"), fctx = f?.getContext("2d");
    if (!el || !c || !f || !ctx || !fctx) return;
    const still = reducedMotion(), root = document.documentElement;
    let pal = currentPal();
    const scene = new PixelScene(c, ctx, pal, phase, 0.8, still);
    scene.trees = TREES; scene.grove = "pine"; scene.accent = 0.14;
    const dinoAt = (i: number) => (window.innerWidth < 700 ? Math.max(0.09, XS[i]! - 0.05) : XS[i]! - 0.04);
    // Ziyaretçi bir durak seçene kadar oyun kendi kendine oynanır (gösterim).
    let at = phase, chosen = false;
    const arrange = () => {
      scene.flags = XS.map((x, i) => ({ x, on: i <= at }));
      scene.walkTo(dinoAt(at), true);
    };
    arrange();

    const game = new RunnerGame(Number(safeLS.get("baun-hi") ?? 0) || 0, {
      onDie: (_s, best) => { if (best) safeLS.set("baun-hi", String(game.hi)); setOver(true); },
    });
    const view = new RunnerView(ctx, scene, game);
    let shown = "";
    let on = false, frozen = false, inView = true, raf = 0, last = 0, intro = -1, stage: Stage | null = null;

    const demo = () => !on && !chosen && !still;
    view.layout(pal); game.reset(7); game.hold = false; if (!still) game.setMode("demo");
    // real: karenin gerçek süresi. Açılış ona bağlıdır; yavaş cihazda kare atlar ama süresi uzamaz.
    const draw = (dt: number, real = dt) => {
      if (intro >= 0 && intro <= T_BREAK - 0.3) scene.measure(); // cam kırılana kadar sahne zaten görünmez
      else if (on || demo()) {
        view.frame(dt, pal);
        if (on) {
          const text = `${pad5(game.score)} · en iyi ${pad5(game.hi)}`;
          if (text !== shown && score.current) { shown = text; score.current.textContent = text; }
        }
      } else scene.render(dt);
      if (intro >= 0 && stage) {
        const before = intro;
        intro += Math.min(0.5, real);
        stage.render(fctx, intro, { cx: demo() ? game.px : scene.dino.x * scene.W, feetY: scene.gy + el.getBoundingClientRect().top, u: scene.u });
        if (cover.current) cover.current.style.display = "none"; // ilk açılış karesi çizildi
        if (before < T_BREAK && intro >= T_BREAK) el.dataset.revealed = "true";
        if (before < T_BREAK + HAND && intro >= T_BREAK + HAND) scene.hideDino = game.hold = false;
        if (skipBtn.current) skipBtn.current.hidden = intro < 1;
        if (intro >= INTRO_END) endIntro();
      }
    };
    // Hareket azaltmada döngü yalnızca kullanıcının başlattığı oyunda döner; sahne tek kare çizilir.
    const running = () => inView && !document.hidden && (intro >= 0 || (!frozen && (on ? game.mode === "play" : !still)));
    const frame = (now: number) => {
      const real = elapsed(now, last); last = now;
      draw(Math.min(0.05, real), real);
      raf = running() ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (raf) return; if (running()) { last = performance.now(); raf = requestAnimationFrame(frame); } else draw(0); };

    const endIntro = () => {
      if (intro < 0) return;
      intro = -1; introPlayed = true; stage = null; scene.hideDino = game.hold = false;
      f.style.display = "none";
      if (skipBtn.current) skipBtn.current.hidden = true;
      document.body.style.overflow = "";
      root.dataset.intro = "skip"; el.dataset.revealed = "true";
    };
    const startIntro = () => {
      if (still || intro >= 0) return;
      engine.current?.play(false);
      const W = window.innerWidth, H = window.innerHeight, d = Math.min(2, window.devicePixelRatio || 1);
      window.scrollTo(0, 0);
      f.width = W * d; f.height = H * d; f.style.width = `${W}px`; f.style.height = `${H}px`; f.style.display = "block";
      document.body.style.overflow = "hidden";
      delete root.dataset.intro; el.dataset.revealed = "false";
      stage = new Stage(W, H, d, pal); scene.walkTo(dinoAt(at), true); scene.hideDino = game.hold = true; intro = 0;
      wake();
    };

    engine.current = {
      go: (i) => {
        if (demo()) { game.setMode("off"); scene.dino.x = game.px / scene.W; scene.anchor(scene.off); } // dinozor koştuğu yerden yürümeye başlar
        at = i; chosen = true;
        scene.flags = XS.map((x, n) => ({ x, on: n <= i }));
        scene.setWeather(i); scene.walkTo(dinoAt(i));
        setStop(i); wake();
      },
      play: (want) => {
        if (on === want) return;
        on = want; setPlaying(want); setOver(false);
        if (want) {
          game.hold = false; game.paused = frozen = false; setPaused(false);
          if (game.mode !== "demo") { view.layout(pal); game.setMode("idle"); }
          game.press(performance.now(), Date.now() & 0xffff); view.follow(); el.focus({ preventScroll: true });
        } else if (demo()) game.resume();
        else { game.setMode("off"); scene.anchor(scene.off); }
        wake();
      },
      pause: (want) => { frozen = want; game.paused = want; setPaused(want); wake(); },
      skip: endIntro,
    };

    const jump = () => { if (game.press(performance.now(), Date.now() & 0xffff)) { setOver(false); wake(); } };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (intro >= 0) endIntro(); else if (on) engine.current?.play(false); return; }
      // Boşluk yalnızca sahne ekrandayken ve bir düğme ya da alan seçili değilken bizimdir; aşağıda sayfayı kaydırır.
      if (intro >= 0 || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.("input,textarea,select,button,a")) return;
      if (!on) { if (e.code === "Space" && !e.repeat && window.scrollY < window.innerHeight * 0.4) { e.preventDefault(); engine.current?.play(true); } return; }
      if (e.key === "ArrowDown") { e.preventDefault(); game.down = true; }
      else if (e.code === "Space" || e.key === "ArrowUp") { e.preventDefault(); if (!e.repeat) jump(); }
    };
    const onKeyUp = (e: KeyboardEvent) => { if (e.key === "ArrowDown") game.down = false; };
    const onTap = () => { if (on) jump(); else if (demo()) engine.current?.play(true); else { scene.hop(); wake(); } };
    const onVis = () => wake();
    const ro = new ResizeObserver(() => { arrange(); if (!raf) draw(0); });
    const io = new IntersectionObserver(([e]) => { inView = e!.isIntersecting; if (inView) wake(); });
    const offPal = onPaletteChange(() => { pal = currentPal(); scene.setPal(pal); view.layout(pal); if (!raf) draw(0); });
    ro.observe(c); io.observe(c);
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKeyUp); window.addEventListener(INTRO_EVENT, startIntro);
    document.addEventListener("visibilitychange", onVis); c.addEventListener("click", onTap);

    if (still || introPlayed || root.dataset.intro === "skip") {
      introPlayed = true; f.style.display = "none"; el.dataset.revealed = "true";
      if (cover.current) cover.current.style.display = "none";
      wake();
    } else (document.fonts?.ready ?? Promise.resolve()).then(() => { if (engine.current) startIntro(); });

    return () => {
      engine.current = null; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); offPal();
      window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); window.removeEventListener(INTRO_EVENT, startIntro);
      document.removeEventListener("visibilitychange", onVis); c.removeEventListener("click", onTap);
      document.body.style.overflow = "";
    };
  }, [phase]);

  const s = STOPS[stop]!;
  return (
    <>
      <section ref={hero} id="hero" tabIndex={-1} data-revealed="false" data-playing={playing} className="hero" aria-label="Game Jam süreci">
        <canvas ref={cv} className="hero-scene" aria-hidden="true" />
        <div className="hero-copy">
          <div className="hero-text rv" aria-live="polite">
            <h1>{s.title}</h1>
            <p>{s.text}{dates[stop] && <strong>{dates[stop]}</strong>}</p>
          </div>
          {playing && (
            <div className="hero-game">
              <span ref={score} className="hero-score" aria-hidden="true">00000</span>
              <p role="status">{over ? "GAME OVER. Yeniden başlamak için boşluğa bas ya da dokun." : "Boşlukla ya da dokunarak zıpla."}</p>
            </div>
          )}
          <div className="hero-actions rv">
            {!playing && action && <Link href={action.href} className="pb pb-main">{action.label}</Link>}
            <button type="button" className="pb" onClick={() => engine.current?.play(!playing)}>{playing ? "Oyundan çık" : "Dinoyla oyna"}</button>
          </div>
          {!playing && <p className="hero-hint rv"><span className="key">Boşluğa bas, sen oyna</span><span className="tap">Dinoya dokun, sen oyna</span></p>}
        </div>
        {!playing && (
          <div className="hero-stops rv" data-fresh={!touched}>
            <span className="hero-track" aria-hidden="true"><i style={{ width: `${(stop / (STOPS.length - 1)) * 100}%` }} /></span>
            <ol aria-label="Sürecin durakları" aria-describedby="stops-tip">
              {STOPS.map((x, i) => (
                <li key={x.label} style={{ left: `${XS[i]! * 100}%` }}>
                  <button type="button" aria-pressed={i === stop} data-past={i < stop} data-nudge={i === (phase + 1) % STOPS.length} onClick={() => { setTouched(true); engine.current?.go(i); }}>
                    <b aria-hidden="true">{i + 1}</b>{x.label}{i === phase && <span className="sr-only"> (etkinlik bu aşamada)</span>}
                    {i === phase && <small aria-hidden="true">şu an</small>}
                  </button>
                </li>
              ))}
            </ol>
            <p id="stops-tip">Bir aşamaya bas, dino seni oraya götürsün.</p>
          </div>
        )}
        <button type="button" className="hero-pause" aria-pressed={paused} aria-label="Hareketi durdur" title={paused ? "Hareketi başlat" : "Hareketi durdur"} onClick={() => engine.current?.pause(!paused)}>
          {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
        </button>
      </section>
      <div ref={cover} className="intro-cover" aria-hidden="true" />
      <canvas ref={fx} className="intro-fx" aria-hidden="true" onClick={() => engine.current?.skip()} />
      <button ref={skipBtn} type="button" hidden className="intro-skip pb" onClick={() => engine.current?.skip()}>Atla</button>
    </>
  );
}
