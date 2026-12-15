"use client";

import { useEffect, useRef, useState } from "react";
import { drawDino, drawFog, leaves, pineRidge, rain, sprite, treeSet } from "@/lib/pixel/draw";
import { currentPal, onPaletteChange, reducedMotion } from "@/lib/pixel/env";
import { clamp, hsh, mix, smooth } from "@/lib/pixel/util";

export type TrackStop = { key: string; title: string; desc: string };

/** Stop konumları: 0.12 … 0.88 arası eşit aralık (dino 0.04+0.84q ile ilerler, son durağa q=1'de varır). */
export const stopXs = (n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? 0.5 : 0.12 + (0.76 * i) / (n - 1)));

/**
 * Süreç parkuru: bölüm sabitlenir, kaydırma = dinozorun parkurdaki konumu. Durakların metni DOM'da
 * (<ol>) durur; tuval yalnızca görseldir. Hareket azaltmada sabit liste gösterilir.
 */
export default function Track({ stops }: { stops: TrackStop[] }) {
  const sec = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const s = sec.current, c = cv.current, ctx = c?.getContext("2d"), ol = list.current;
    if (!s || !c || !ctx || !ol) return;
    const reduce = reducedMotion();
    const xs = stopXs(stops.length), mids = xs.slice(0, -1).map((x, i) => (x + xs[i + 1]!) / 2);
    let W = 0, H = 0, u = 4, gy = 0, p = 0, dir = 1, lastMove = 0, act = -2, timer = 0, interval = 0, tick = false, lastY = window.scrollY;

    const progress = () => { if (reduce) return 1; const tot = s.offsetHeight - window.innerHeight; return tot > 0 ? clamp(-s.getBoundingClientRect().top / tot) : 1; };
    const draw = () => {
      if (!W) return;
      const pal = currentPal(), q = clamp((p - 0.05) / 0.85), pos = 0.04 + 0.84 * q, off = pos * W * 0.6, tm = performance.now() / 1000;
      ctx.clearRect(0, 0, W, H);
      const wMist = (1 - smooth((pos - 0.22) / 0.2)) * 0.95 + 0.25 * smooth((pos - 0.85) / 0.1);
      const wLeaf = smooth((pos - 0.2) / 0.12) * (1 - smooth((pos - 0.5) / 0.1));
      const wRain = smooth((pos - 0.45) / 0.13) * (1 - smooth((pos - 0.84) / 0.06));
      pineRidge(ctx, W, gy, H * 0.3, mix(pal.bg, pal.line, 0.35), 3, Math.max(14, W / 50), off * 0.5);
      ctx.globalAlpha = 0.55 * wMist; drawFog(ctx, W, gy - H * 0.35, H * 0.4, pal, 0.95, 8, 2, off * 0.3 + tm * 10); ctx.globalAlpha = 1;
      pineRidge(ctx, W, gy, H * 0.16, mix(pal.bg, pal.line, 0.65), 5, Math.max(10, W / 70), off);
      ctx.fillStyle = pal.surface; ctx.fillRect(0, gy, W, H - gy);
      ctx.globalAlpha = 0.7; ctx.fillStyle = pal.muted; ctx.fillRect(0, gy, W, 3); ctx.globalAlpha = 0.35;
      for (let i = 0; i < 44; i++) {
        const span = W * 1.5, x = ((((hsh(i, 7) * span - off * 1.6) % span) + span) % span) - W * 0.25; if (x > W) continue;
        ctx.fillStyle = pal.grid; ctx.fillRect(Math.round(x), Math.round(gy + 10 + hsh(i, 8) * (H - gy - 16)), 8 + hsh(i, 9) * 14, 2);
      }
      ctx.globalAlpha = 1;
      const reached = xs.map((x) => pos >= x - 0.005);
      xs.forEach((x, i) => {
        const px = Math.round(x * W);
        ctx.fillStyle = reached[i] ? pal.fg : pal.line; ctx.fillRect(Math.round(px - u / 2), gy - 16 * u, u, 16 * u);
        ctx.fillStyle = reached[i] ? pal.ember : pal.line; ctx.fillRect(Math.round(px + u / 2), gy - 16 * u, 6 * u, 4 * u);
      });
      const ol2 = mix("#000000", pal.bg, 0.5), T0 = treeSet(pal)[0]; let jump = 0;
      mids.forEach((m) => {
        sprite(ctx, T0, m * W - (T0[0]!.length * u) / 2, gy, u, pal.tree, ol2);
        const dd = (pos - m) / 0.036; if (Math.abs(dd) < 1) jump = Math.max(jump, Math.sin((Math.PI * (dd + 1)) / 2) * 19 * u);
      });
      const moving = performance.now() - lastMove < 180, x = pos * W, step = jump ? 0.5 : moving ? (pos * W) / (18 * u) : 0;
      ctx.save(); ctx.translate(Math.round(x), 0); if (dir < 0) ctx.scale(-1, 1);
      ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(0, gy + 2, 9 * u * (1 - jump / (60 * u)), 1.2 * u, 0, 0, 7); ctx.fill();
      drawDino(ctx, { cx: 0, feetY: gy - jump, u, step, pal, fog: 0, bob: moving && !jump ? 0.5 : 0 });
      ctx.restore();
      rain(ctx, W, H, tm, wRain, mix(pal.fg, pal.fog, 0.4)); leaves(ctx, W, H, tm, wLeaf, pal.leaf, W * 0.1);
      const a = reached.lastIndexOf(true);
      if (a !== act) { act = a; setActive(a); }
    };
    const layout = () => {
      const r = c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; c.width = W * d; c.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      u = W < 560 ? 3 : W < 900 ? 4 : 5; gy = Math.round(H * 0.84);
      ol.style.setProperty("--stop-top", `${Math.max(4, gy - 23 * u - 62)}px`);
      act = -2; p = progress(); draw();
    };
    const onScroll = () => {
      const dy = window.scrollY - lastY; lastY = window.scrollY;
      const r = s.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight && !tick) {
        tick = true;
        requestAnimationFrame(() => { tick = false; if (dy) dir = dy > 0 ? 1 : -1; p = progress(); lastMove = performance.now(); draw(); clearTimeout(timer); timer = window.setTimeout(draw, 200); });
      }
    };
    layout();
    const ro = new ResizeObserver(layout); ro.observe(c);
    const io = new IntersectionObserver((es) => es.forEach((e) => { clearInterval(interval); if (e.isIntersecting && !reduce) interval = window.setInterval(draw, 66); }));
    io.observe(s);
    const off = onPaletteChange(draw);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { ro.disconnect(); io.disconnect(); off(); window.removeEventListener("scroll", onScroll); clearTimeout(timer); clearInterval(interval); };
  }, [stops]);

  const xs = stopXs(stops.length);
  const cur = active >= 0 ? stops[active] : null;
  return (
    <section ref={sec} id="surec" className="track-sec" aria-labelledby="surec-baslik">
      <div className="track-pin">
        <p className="label">Süreç</p>
        <h2 id="surec-baslik" className="track-title font-block">{stops.length} DURAK, TEK PARKUR</h2>
        <div className="track">
          <canvas ref={cv} aria-hidden="true" />
          <ol ref={list} className="stops">
            {stops.map((st, i) => (
              <li key={st.key} style={{ ["--x" as string]: xs[i] }} className={i <= active ? "on" : ""}>
                <b>{i === stops.length - 1 ? "BOSS" : `LVL ${i + 1}`}</b>
                <span>{st.title}</span>
                <em>{st.desc}</em>
              </li>
            ))}
          </ol>
        </div>
        <div className="stop-detail" aria-live="polite">
          <h3>{cur ? `${active === stops.length - 1 ? "BOSS" : `LVL ${active + 1}`} · ${cur.title.toLocaleUpperCase("tr-TR")}` : "SÜREÇ BAŞLIYOR"}</h3>
          <p>{cur ? cur.desc : "Aşağı kaydırdıkça dinozor parkurda ilerler. Her durakta o aşamanın ne olduğunu göreceksin."}</p>
        </div>
      </div>
    </section>
  );
}
