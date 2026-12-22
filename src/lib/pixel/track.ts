/** Panel parkuru (yalnızca tarayıcıda): landing'deki duraklar, bayraklar ve dinozorun küçük hali. */
import { drawDino, drawFog, pineRidge, rain, sprite, treeSet } from "./draw";
import type { ScenePal } from "./palette";
import { mix } from "./util";

type Ctx = CanvasRenderingContext2D;

/** Durakların yatay konumu (0–1). DOM'daki durak adları da aynı değeri kullanır. */
export const TRACK_XS = [0.12, 0.272, 0.424, 0.576, 0.728, 0.88];

/** `pos`: dinozorun konumu (0–1), `moving`: koşuyor mu. */
export function drawTrack(c: Ctx, W: number, H: number, pal: ScenePal, pos: number, moving: boolean, time: number) {
  const tall = H > 130, u = H > 170 ? 4 : tall ? 3 : 2, gy = Math.round(H * (tall ? 0.88 : 0.9));
  c.clearRect(0, 0, W, H);
  pineRidge(c, W, gy, H * 0.42, mix(pal.bg, pal.line, 0.3), 3, Math.max(14, W / 60), pos * W * 0.12);
  c.globalAlpha = 0.4; drawFog(c, W, gy - H * 0.4, H * 0.42, pal, 0.9, tall ? 8 : 4, 2, time * 8); c.globalAlpha = 1;
  pineRidge(c, W, gy, H * 0.2, mix(pal.bg, pal.line, 0.6), 5, Math.max(9, W / 90), pos * W * 0.25);
  c.fillStyle = pal.surface; c.fillRect(0, gy, W, H - gy);
  c.globalAlpha = 0.7; c.fillStyle = pal.muted; c.fillRect(0, gy, W, tall ? 3 : 2); c.globalAlpha = 1;
  for (const q of TRACK_XS) {
    const x = Math.round(q * W), on = pos >= q - 0.003;
    c.fillStyle = on ? pal.fg : pal.line; c.fillRect(x - u / 2, gy - 14 * u, u, 14 * u);
    c.fillStyle = on ? pal.ember : pal.line; c.fillRect(x + u / 2, gy - 14 * u, 6 * u, 4 * u);
  }
  const tree = treeSet(pal)[0];
  let jump = 0;
  for (let i = 1; i < TRACK_XS.length; i++) {
    const mid = (TRACK_XS[i]! + TRACK_XS[i - 1]!) / 2;
    sprite(c, tree, mid * W - (tree[0]!.length * u) / 2, gy, u, pal.tree, mix("#000000", pal.bg, 0.5));
    const dd = (pos - mid) / 0.036;
    if (Math.abs(dd) < 1) jump = Math.max(jump, Math.sin((Math.PI * (dd + 1)) / 2) * 14 * u);
  }
  drawDino(c, { cx: pos * W - 13 * u, feetY: gy - jump, u, step: jump ? 0.5 : moving ? (pos * W) / (9 * u) : 0, pal, bob: moving && !jump ? 0.5 : 0 });
  rain(c, W, H, time, tall ? 0.5 : 0.25, mix(pal.fg, pal.fog, 0.4));
}
