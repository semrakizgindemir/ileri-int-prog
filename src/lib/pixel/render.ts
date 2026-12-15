/** Hero oyununun çizimi (tarayıcı). Motor: runner.ts. */
import { drawDino, drawFog, leaves, pineRidge, rain, sprite, turbine } from "./draw";
import type { ScenePal } from "./palette";
import type { RunnerGame } from "./runner";
import { clamp, hsh, mix, rng } from "./util";

type Ctx = CanvasRenderingContext2D;

/** Sabit arka plan (gökyüzü, yıldız, güneş, zemin) — yalnızca boyut/palet değişince yeniden kurulur. */
export function buildBg(W: number, H: number, hz: number, d: number, pal: ScenePal): HTMLCanvasElement {
  const bg = document.createElement("canvas"); bg.width = W * d; bg.height = H * d;
  const c = bg.getContext("2d")!; c.setTransform(d, 0, 0, d, 0, 0);
  let g = c.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, pal.sky[0]); g.addColorStop(0.55, pal.sky[1]); g.addColorStop(1, pal.sky[2]); c.fillStyle = g; c.fillRect(0, 0, W, hz + 1);
  const r = rng(11);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,235,220,${(0.2 + 0.35 * r()) * (1 - pal.mist * 0.7)})`; c.fillRect(Math.round(r() * W), Math.round(r() * hz * 0.7), 3, 3); }
  const b = Math.max(5, Math.round(H / 80)), R = H * 0.16, scx = W * (W < 900 ? 0.72 : 0.3), scy = hz - H * 0.1;
  for (let y = -R; y <= R; y += b) for (let x = -R; x <= R; x += b) {
    if (Math.hypot(x + b / 2, y + b / 2) > R) continue;
    const row = Math.floor((y + R) / b); if (y > 0 && row % 4 < Math.floor((y / R) * 3.2)) continue;
    c.fillStyle = mix(pal.sun2, pal.sun, clamp((y + R) / (2 * R))); c.fillRect(Math.round(scx + x), Math.round(scy + y), b + 0.5, b + 0.5);
  }
  g = c.createLinearGradient(0, hz, 0, H);
  g.addColorStop(0, mix(pal.ground, pal.fog, 0.5)); g.addColorStop(0.3, pal.ground); g.addColorStop(1, mix(pal.ground, "#000000", 0.35)); c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
  g = c.createLinearGradient(0, H * 0.9, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, pal.bg); c.fillStyle = g; c.fillRect(0, H * 0.9, W, H * 0.1 + 1);
  return bg;
}

export function drawRunner(c: Ctx, g: RunnerGame, pal: ScenePal, bg: HTMLCanvasElement | null, d: number) {
  if (!bg) return;
  const { W, H, u, hz, gy, dist } = g, tm = g.time;
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.drawImage(bg, 0, 0, W, H);
  const pz = Math.max(10, Math.round(W / 70));
  pineRidge(c, W, hz, H * 0.1, mix(pal.sky[1], pal.fog, 0.5), 3, pz, dist * 0.05);
  const TS = Math.round(W * 0.32), toff = dist * 0.04, ti0 = Math.floor(toff / TS);
  for (let k = ti0; k * TS - toff < W + TS; k++) if (hsh(k, 41) < 0.75) turbine(c, k * TS - toff + hsh(k, 42) * TS * 0.6, hz - H * 0.015, H * (0.17 + 0.06 * hsh(k, 43)), tm * 0.9 + k * 1.9, mix(pal.turb, pal.fog, 0.35));
  c.globalAlpha = 0.5; drawFog(c, W, hz - H * 0.13, H * 0.2, pal, pal.mist, 8, 1, tm * 14 + dist * 0.03); c.globalAlpha = 1;
  pineRidge(c, W, hz + 2, H * 0.06, mix(pal.ground, pal.fog, 0.3), 5, Math.round(pz * 0.8), dist * 0.12);
  // zemin: derinliğe göre hızlanan kırıntılar + şerit çizgisi
  const f0 = (gy - hz) / (H - hz);
  for (let k = 1; k <= 7; k++) {
    const f = Math.pow(k / 7, 1.5), y = hz + (H - hz) * f, sp = g.v * (f / f0), span = W * 1.4;
    for (let i = 0; i < 7; i++) {
      const x = ((((hsh(k * 31 + i, 9) * span - dist * (sp / Math.max(g.v, 1))) % span) + span) % span) - W * 0.2; if (x > W) continue;
      c.globalAlpha = 0.18 + 0.4 * f; c.fillStyle = pal.grid; c.fillRect(Math.round(x), Math.round(y), Math.round((6 + 22 * f) * (u / 5)), Math.max(2, Math.round(f * u * 0.8)));
    }
  }
  c.globalAlpha = 0.35; c.fillStyle = pal.fg; c.fillRect(0, Math.round(gy + 2), W, Math.max(2, Math.round(u * 0.5))); c.globalAlpha = 1;
  // engeller
  const ol = mix("#000000", pal.bg, 0.5);
  for (const o of g.obs) {
    const sx = o.x - dist; if (sx > W + 20 || sx + o.w < -20) continue;
    for (let i = 0; i < o.n; i++) sprite(c, o.spr, sx + i * (o.sw + u), gy, u, pal.tree, ol);
  }
  for (const p of g.dust) { c.globalAlpha = clamp(p.life / p.max) * 0.6; c.fillStyle = mix(pal.fog, pal.fg, 0.4); c.fillRect(Math.round(p.x), Math.round(p.y - p.s), Math.ceil(p.s), Math.ceil(p.s)); }
  c.globalAlpha = 1;
  if (!g.hold) {
    c.fillStyle = "rgba(0,0,0,0.4)"; const sh = 1 - clamp(g.y / (34 * u)) * 0.5;
    c.beginPath(); c.ellipse(g.px, gy + 1, 9 * u * sh, 1.2 * u * sh, 0, 0, 7); c.fill();
    drawDino(c, { cx: g.px, feetY: gy - g.y, u, step: g.ground ? g.step : 0.5, open: g.mode === "over" ? 1 : 0, pal, fog: 0, bob: g.ground && g.mode !== "over" && g.mode !== "idle" ? 0.5 : 0 });
  }
  c.globalAlpha = 0.22 * pal.mist; drawFog(c, W, hz + H * 0.02, H * 0.22, pal, pal.mist, 10, 3, tm * 30 + dist * 0.25); c.globalAlpha = 1;
  rain(c, W, H, tm, pal.rain, mix(pal.fg, pal.fog, 0.4)); leaves(c, W, H, tm, pal.leaves, pal.leaf, W * 0.1);
}
