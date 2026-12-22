"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { currentPal, reducedMotion, safeLS } from "@/lib/pixel/env";
import { drawTrack, TRACK_XS } from "@/lib/pixel/track";

export type TrackStop = { title: string; href: string | null };

/**
 * Panelin ana menüsü: altı duraklı parkur. Dinozor etkinliğin bulunduğu durakta bekler, durak değişince yürür.
 * Metinler gerçek bağlantıdır; tuval yalnızca görseldir. Hareket azaltmada tek kare çizilir.
 */
export default function StageTrack({ id, stops, phase, current, tall }: { id: string; stops: TrackStop[]; phase: number; current: number; tall: boolean }) {
  const scroller = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const pos = useRef<number | null>(null);

  useEffect(() => {
    const c = cv.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const still = reducedMotion(), target = TRACK_XS[phase] ?? TRACK_XS[0]!;
    // Yürüyüş yalnızca bu sekmede ilk girişte ya da aşama değişince oynar; her yüklemede tekrarlanmaz.
    const seen = safeLS.get(`baun-track:${id}`);
    safeLS.set(`baun-track:${id}`, String(phase));
    pos.current ??= still || seen === String(phase) ? target : seen !== null ? TRACK_XS[Number(seen)] ?? -0.06 : -0.06;
    let last = performance.now();
    const paint = () => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), r = c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      last = now;
      if (!r.width) return;
      if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      let p = pos.current!;
      const go = still ? 0 : target - p, moving = Math.abs(go) > 0.002;
      p = moving ? p + Math.sign(go) * Math.min(Math.abs(go), dt * 0.35) : target;
      pos.current = p;
      drawTrack(ctx, r.width, r.height, currentPal(), p, moving, still ? 1 : now / 1000);
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(c);
    const timer = still ? 0 : window.setInterval(() => { if (!document.hidden) paint(); }, 60);
    return () => { ro.disconnect(); clearInterval(timer); };
  }, [id, phase]);

  // Dar ekranda parkur yana kayar: açık olan (yoksa etkinliğin bulunduğu) durak ortalanır.
  useEffect(() => {
    const s = scroller.current;
    if (s) s.scrollLeft = (TRACK_XS[current >= 0 ? current : phase] ?? 0) * s.scrollWidth - s.clientWidth / 2;
  }, [phase, current]);

  return (
    <nav ref={scroller} className="trk" data-tall={tall} aria-label="Etkinlik aşamaları">
      <div>
        <canvas ref={cv} aria-hidden="true" />
        <ol>
          {stops.map((s, i) => {
            const body = (
              <>
                <b>{i === stops.length - 1 ? "BOSS" : `LVL ${i + 1}`}</b>
                <span>{s.title}</span>
                {i === phase && <em className="sr-only">(etkinlik bu aşamada)</em>}
              </>
            );
            return (
              <li key={s.title} style={{ left: `${TRACK_XS[i]! * 100}%` }} data-reached={i <= phase}>
                {s.href ? <Link href={s.href} aria-current={i === current ? "page" : undefined}>{body}</Link> : <span className="trk-off">{body}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
