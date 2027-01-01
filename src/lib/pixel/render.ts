/** Koşu oyununun çizimi (tarayıcı). Arka plan ve hava sahneden gelir (scene.ts); motor: runner.ts. */
import { drawDino, sprite, treeSet } from "./draw";
import type { ScenePal } from "./palette";
import type { RunnerGame } from "./runner";
import type { PixelScene } from "./scene";
import { clamp, mix } from "./util";

export function drawRunner(c: CanvasRenderingContext2D, g: RunnerGame, pal: ScenePal) {
  const { W, u, gy, dist } = g;
  for (const o of g.obs) {
    const sx = o.x - dist; if (sx > W + 20 || sx + o.w < -20) continue;
    for (let i = 0; i < o.n; i++) sprite(c, o.spr, sx + i * (o.sw + u), gy, u, pal.tree, pal.ink);
  }
  for (const p of g.dust) { c.globalAlpha = clamp(p.life / p.max) * 0.6; c.fillStyle = mix(pal.fog, pal.fg, 0.4); c.fillRect(Math.round(p.x), Math.round(p.y - p.s), Math.ceil(p.s), Math.ceil(p.s)); }
  c.globalAlpha = 1;
  if (g.hold) return;
  c.fillStyle = pal.day ? "rgba(20,41,74,0.28)" : "rgba(0,0,0,0.4)"; const sh = 1 - clamp(g.y / (34 * u)) * 0.5;
  c.beginPath(); c.ellipse(g.px, gy + 1, 9 * u * sh, 1.2 * u * sh, 0, 0, 7); c.fill();
  drawDino(c, { cx: g.px, feetY: gy - g.y, u, step: g.ground ? g.step : 0.5, open: g.mode === "over" ? 1 : 0, pal, fog: 0, bob: g.ground && g.mode !== "over" && g.mode !== "idle" ? 0.5 : 0 });
}

/** Oyunu sahnenin içinde oynatır: aynı gök, aynı kıyı, aynı zemin. Devralma ve geri dönüşte manzara zıplamaz. */
export class RunnerView {
  private shift = 0; private prev = 0;
  constructor(private ctx: CanvasRenderingContext2D, private scene: PixelScene, private game: RunnerGame) {}

  layout(pal: ScenePal) {
    const { scene: s, game: g } = this;
    s.measure(); g.layout(s.W, s.H, s.gy, s.u); g.setTrees(treeSet(pal, s.grove));
  }
  /** Manzarayı sahnenin son kaldığı yerden sürdürür. */
  follow() { this.shift = this.scene.off - this.game.dist * 0.1; this.prev = this.game.dist; }
  frame(dt: number, pal: ScenePal) {
    const { scene: s, game: g } = this;
    s.measure();
    if (g.W !== Math.round(s.W) || g.H !== Math.round(s.H)) this.layout(pal);
    g.update(dt);
    if (g.dist < this.prev) this.shift += this.prev * 0.1; // oyun yeniden başladı, mesafe sıfırlandı
    this.prev = g.dist;
    const off = this.shift + g.dist * 0.1;
    s.backdrop(dt, off, off * 10); drawRunner(this.ctx, g, pal); s.front();
  }
}
