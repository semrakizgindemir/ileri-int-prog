/** Körfez manzarası. Gündüz: bulut, Kaz Dağı sırtı, adalar, zeytinlik, mahalle, kumsal, tarla. Gece: aynı kıyı, çam ve ay ışığı. */
import { boat, grain, mill, parasol, town } from "./coast";
import { drawFog, pineRidge } from "./draw";
import type { ScenePal } from "./palette";
import { clamp, hsh, mix, smooth } from "./util";

type Ctx = CanvasRenderingContext2D;

/** Yumuşak tepe profili (0–1): iki oktavlı değer gürültüsü. */
function ridge(x: number, seed: number) {
  const n = (v: number, s: number) => { const i = Math.floor(v), f = smooth(v - i); return hsh(i, s) * (1 - f) + hsh(i + 1, s) * f; };
  return n(x, seed) * 0.72 + n(x * 2.7, seed + 9) * 0.28;
}
/** Basamaklı (piksel) tepe. wave: bir tepenin genişliği. */
export function hill(c: Ctx, W: number, base: number, h: number, color: string, seed: number, px: number, wave: number, off: number, low = 0.35) {
  c.fillStyle = color;
  const i0 = Math.floor(off / px), x0 = i0 * px - off;
  for (let k = 0; x0 + k * px < W; k++) {
    const y = Math.round((h * (low + (1 - low) * ridge(((i0 + k) * px) / wave, seed))) / px) * px;
    c.fillRect(Math.round(x0 + k * px), Math.round(base - y), px + 1, Math.ceil(y) + 1);
  }
}
/** Aynı tepenin x noktasındaki üst kenarı (ekran y). */
const crest = (base: number, h: number, seed: number, px: number, wave: number, off: number, low: number) => (x: number) =>
  base - Math.round((h * (low + (1 - low) * ridge((Math.floor((x + off) / px) * px) / wave, seed))) / px) * px;
export function clouds(c: Ctx, W: number, H: number, t: number, amt: number, px: number, color: string, shade: string) {
  if (amt <= 0.02) return;
  const n = 6, span = W * 1.4;
  for (let i = 0; i < n; i++) {
    const s = px * (1 + Math.floor(hsh(i, 52) * 2)) * 0.9, w = 9 + Math.floor(hsh(i, 53) * 8), sp = 5 + 9 * hsh(i, 54) + amt * 10;
    const x = ((((i / n + hsh(i, 51) * 0.1) * span - t * sp) % span) + span) % span - W * 0.2, y = H * (0.07 + 0.42 * hsh(i, 55));
    c.globalAlpha = clamp(amt * 3 - hsh(i, 56) * 1.6) * 0.95;
    for (const [dy, inset, len] of [[0, 0.35, 0.3], [1, 0.18, 0.6], [2, 0.04, 0.9], [3, 0, 1]] as const) {
      c.fillStyle = dy === 3 ? shade : color;
      c.fillRect(Math.round(x + Math.round(w * inset) * s), Math.round(y + dy * s), Math.round(Math.round(w * len) * s), Math.ceil(s));
    }
  }
  c.globalAlpha = 1;
}
/** Körfez: düz su, güneşin altında toplanan ışıltılar. */
export function sea(c: Ctx, W: number, y: number, h: number, t: number, sunX: number, px: number, color: string, glint: string) {
  c.fillStyle = color; c.fillRect(0, Math.round(y), W, Math.ceil(h) + 1);
  c.fillStyle = mix(color, glint, 0.45); c.fillRect(0, Math.round(y), W, Math.max(2, Math.round(px * 0.3)));
  c.fillStyle = glint;
  for (let i = 0; i < 90; i++) {
    const near = hsh(i, 61) - 0.5, x = i < 55 ? sunX + near * W * 0.16 : hsh(i, 62) * W, on = 0.5 + 0.5 * Math.sin(t * (0.8 + hsh(i, 63)) + i);
    c.globalAlpha = (i < 55 ? 0.85 : 0.4) * on;
    c.fillRect(Math.round(x), Math.round(y + 4 + hsh(i, 64) * (h - 6)), Math.round(px * (0.8 + hsh(i, 65))), Math.max(2, Math.round(px * 0.3)));
  }
  c.globalAlpha = 1;
}
/** Tepedeki zeytinler: yuvarlak, gövdeli küçük kümeler. */
export function olives(c: Ctx, W: number, base: number, h: number, seed: number, px: number, wave: number, off: number, low: number, crown: string, trunk: string) {
  const gap = px * 5, i0 = Math.floor(off / gap);
  for (let k = i0; k * gap - off < W + gap; k++) {
    if (hsh(k, seed + 70) < 0.55) continue;
    const wx = k * gap + hsh(k, seed + 71) * px * 2, x = wx - off, y = base - Math.round((h * (low + (1 - low) * ridge(wx / wave, seed))) / px) * px;
    const s = Math.max(2, Math.round(px * (0.42 + 0.25 * hsh(k, seed + 72))));
    c.fillStyle = trunk; c.fillRect(Math.round(x - s / 2), Math.round(y - s * 2), s, s * 2 + 2);
    c.fillStyle = crown; c.fillRect(Math.round(x - s * 2.5), Math.round(y - s * 4), s * 5, s * 2); c.fillRect(Math.round(x - s * 1.5), Math.round(y - s * 5), s * 3, s * 4);
  }
}
/** Körfezdeki adalar: ufukta alçak, düz tabanlı kümeler. */
function islands(c: Ctx, W: number, base: number, h: number, px: number, off: number, color: string) {
  const gap = W * 0.46; c.fillStyle = color;
  for (let k = Math.floor(off / gap) - 1; k * gap - off < W + gap; k++) {
    const len = gap * (0.3 + 0.3 * hsh(k, 75)), x = k * gap - off + hsh(k, 76) * gap * 0.4, top = h * (0.5 + 0.5 * hsh(k, 77));
    for (let i = 0; i * px < len; i++) { const f = (i * px) / len, y = Math.round((top * Math.sin(Math.PI * f) * (0.75 + 0.25 * hsh(i + k * 50, 78))) / px) * px; if (y > 0) c.fillRect(Math.round(x + i * px), Math.round(base - y), px + 1, y + 1); }
  }
}
const SAND = "#f6e6bd";
/** Ön şerit: bir buğday tarlası, bir kumsal. Kumsalda şemsiyeler var. */
function shore(c: Ctx, W: number, H: number, gy: number, px: number, off: number, pal: ScenePal) {
  const q = pal.day!, h = H * 0.085, wave = W * 0.24, low = 0.3, field = Math.max(620, H * 1.1), top = crest(gy, h, 45, px, wave, off, low), ear = mix(q.wheat, "#b9742a", 0.38);
  // Kumsal ile tarlanın sınırı düz değil, birkaç sütun iç içe geçer.
  const sandy = (w: number) => ((Math.floor(w / field) % 2) + 2) % 2 === 0;
  const s = Math.max(2, Math.round(px / 3)), i0 = Math.floor(off / px);
  for (let k = i0; k * px - off < W; k++) {
    const x = k * px - off, y = top(x + 1), sand = sandy(k * px + (hsh(k, 97) - 0.5) * px * 6);
    c.fillStyle = sand ? SAND : q.wheat; c.fillRect(Math.round(x), y, px + 1, gy - y + 1);
    c.fillStyle = sand ? mix(SAND, pal.ground, 0.7) : ear;
    for (let z = px * 0.4, j = 0; z < gy - y; z += px * 0.9, j++) if (hsh(k + j * 3, 95) > (sand ? 0.82 : 0.35)) c.fillRect(Math.round(x + (j % 2) * s * 1.5), Math.round(y + z), sand ? s * 2 : s, sand ? s : s * 2);
  }
  const g = grain(H), gap = g * 24;
  for (let k = Math.floor(off / gap) - 1; k * gap - off < W + gap; k++) {
    const w = k * gap + hsh(k, 98) * g * 8;
    if (hsh(k, 99) > 0.28 && sandy(w - gap * 0.6) && sandy(w + gap * 0.6)) parasol(c, w - off, top(w - off) + g * 2, g, Math.floor(hsh(k, 96) * 3), pal);
  }
}
export type SkyTone = { mid: string; low: string; sun: string; sunX: number; cloud: number };
type View = { W: number; H: number; gy: number; px: number; t: number; off: number; pal: ScenePal; w: SkyTone };
/** Kıyıdaki sabit parçalar: sırtın üstünde mahalle ve değirmen, açıkta tekneler. Kaydıkça sırayla gelir. */
function harbour(c: Ctx, v: View, hz: number, top: (x: number) => number, off: number) {
  const { W, H, t, pal } = v, p = grain(H), cell = Math.max(p * 150, W * 0.5);
  for (let k = Math.floor(off / cell) - 1; k * cell - off < W + cell; k++) {
    const x = k * cell - off, big = ((k % 2) + 2) % 2 === 1, n = big ? 7 : 3;
    town(c, x + cell * (big ? 0.5 : 0.28), top, p, n, 100 + k, pal);
    if (big) { const mx = x + cell * 0.5 + p * 62; mill(c, mx, top(mx), p, t * 0.45, pal); }
  }
}
function fleet(c: Ctx, v: View, hz: number, off: number) {
  const { W, H, gy, t, pal } = v, p = grain(H), gap = Math.max(p * 62, W * 0.2);
  for (let k = Math.floor(off / gap) - 1; k * gap - off < W + gap; k++) if (hsh(k, 110) > 0.25) {
    const near = hsh(k, 111); boat(c, k * gap - off + near * gap * 0.5, hz + (gy - hz) * (0.12 + 0.22 * near), Math.max(2, p - (near < 0.5 ? 1 : 0)), hsh(k, 112) > 0.38 ? "sail" : "fisher", Math.floor(hsh(k, 113) * 3), t, pal);
  }
}
/** Denizin gökle birleştiği çizgi. */
export const horizon = (H: number, gy: number, bay: boolean) => gy - H * (bay ? 0.3 : 0.17);
/**
 * Ufuktan koşulan yere kadar bütün katmanlar. off: kayma (px). bay: ön kıyı çizilmez, körfez açık kalır
 * (takım teknelerinin durduğu pano); mahalle karşı kıyıdadır.
 */
export function landscape(c: Ctx, v: View, bay = false) {
  const { W, H, gy, px, t, off, pal, w } = v, hz = horizon(H, gy, bay);
  if (!pal.day) return nightCoast(c, v, hz, bay);
  const q = pal.day, warm = (x: string, k: number) => mix(x, w.low, k), far = mix(q.far, w.mid, 0.3);
  clouds(c, W, gy, t, w.cloud, px, "#ffffff", mix("#ffffff", w.mid, 0.5));
  hill(c, W, hz, H * 0.2, mix(far, w.mid, 0.34), 21, px, W * 0.34, off * 0.4, 0.15);
  hill(c, W, hz, H * 0.11, far, 27, px, W * 0.22, off * 0.7, 0.1);
  if (bay) {
    hill(c, W, hz + 2, H * 0.08, warm(q.hill, 0.25), 33, px, W * 0.3, off, 0.3);
    harbour(c, v, hz, crest(hz + 2, H * 0.08, 33, px, W * 0.3, off, 0.3), off);
    sea(c, W, hz, gy - hz, t, w.sunX, px, warm(q.sea, 0.14), w.sun);
    return;
  }
  sea(c, W, hz, gy - hz, t, w.sunX, px, warm(q.sea, 0.14), w.sun);
  islands(c, W, hz + 3, H * 0.045, px, off * 0.8, mix(far, q.olive, 0.45));
  fleet(c, v, hz, off * 0.95);
  hill(c, W, gy, H * 0.14, warm(q.hill, 0.18), 33, px, W * 0.3, off * 1.2, 0.35);
  olives(c, W, gy, H * 0.14, 33, px, W * 0.3, off * 1.2, 0.35, warm(q.olive, 0.1), mix(pal.ink, q.wheat, 0.45));
  harbour(c, v, hz, crest(gy, H * 0.14, 33, px, W * 0.3, off * 1.2, 0.35), off * 1.2);
  shore(c, W, H, gy, px, off * 2, pal);
}
/** Yanan pencerelerin suya vuran ışığı: kıyıdan aşağı seyrelen kısa çizgiler. */
function lampGlow(c: Ctx, x: number, half: number, y: number, h: number, p: number, t: number, color: string) {
  c.fillStyle = color;
  for (let i = 0; i < 34; i++) {
    const d = hsh(i, 121) ** 1.6; c.globalAlpha = (1 - d) * (0.35 + 0.35 * Math.sin(t * (1 + hsh(i, 122)) + i));
    if (c.globalAlpha > 0.02) c.fillRect(Math.round(x + (hsh(i, 123) - 0.5) * 2 * half), Math.round(y + p + d * h * 0.7), Math.round(p * (1.5 + 2 * hsh(i, 124))), Math.max(2, Math.round(p * 0.5)));
  }
  c.globalAlpha = 1;
}
/**
 * Aynı kıyının yağmurlu gecesi, açılış sahnesinin katmanlarıyla: ayın önünde iki sıra çam, noktalı sis, ay ışığı vuran
 * körfez, pencereleri yanan mahalle, en önde koyu çamlar. cloud burada sis miktarıdır.
 */
function nightCoast(c: Ctx, v: View, hz: number, bay: boolean) {
  const { W, H, gy, px, t, off, pal, w } = v, fog = mix(pal.fog, w.low, 0.3), water = mix(pal.ground, w.mid, 0.72), land = mix(pal.ground, w.mid, 0.3), moon = mix(w.sun, pal.line, 0.15);
  const pz = clamp(Math.round(W / 84), 9, 20), cell = Math.max(4, Math.round(H / 105)), mist = clamp(w.cloud);
  pineRidge(c, W, hz, H * 0.12, mix(w.mid, fog, 0.38), 3, pz, off * 0.3);
  c.globalAlpha = 0.6; drawFog(c, W, hz - H * 0.16, H * 0.21, pal, 0.4 + mist * 0.5, cell, 1, t * 14 + off * 0.2); c.globalAlpha = 1;
  pineRidge(c, W, hz + 2, H * 0.07, mix(pal.ground, w.mid, 0.55), 5, Math.round(pz * 0.85), off * 0.6);
  sea(c, W, hz, gy - hz, t, w.sunX, px, water, moon);
  const p = grain(H), gap = Math.max(p * 150, W * 0.5), glow = (o: number, y: number) => {
    for (let k = Math.floor(o / gap) - 1; k * gap - o < W + gap; k++) { const big = ((k % 2) + 2) % 2 === 1; lampGlow(c, k * gap - o + gap * (big ? 0.5 : 0.28), p * (big ? 42 : 18), y, gy - y, p, t, pal.ember); }
  };
  if (bay) { harbour(c, v, hz, () => hz + 2, off); glow(off, hz); }
  else {
    fleet(c, v, hz, off * 0.95);
    hill(c, W, gy, H * 0.13, land, 33, px, W * 0.3, off * 1.2, 0.35);
    olives(c, W, gy, H * 0.13, 33, px, W * 0.3, off * 1.2, 0.35, mix(land, pal.tree, 0.22), pal.ground);
    harbour(c, v, hz, crest(gy, H * 0.13, 33, px, W * 0.3, off * 1.2, 0.35), off * 1.2);
  }
  c.globalAlpha = 0.15 * (0.4 + mist); drawFog(c, W, hz + H * 0.01, (gy - hz) * 0.95, pal, 0.55, cell, 4, t * 22 + off); c.globalAlpha = 1;
  if (!bay) pineRidge(c, W, gy, H * 0.055, mix(pal.ground, w.mid, 0.1), 7, Math.max(10, Math.round(W / 90)), off * 2);
}
/** Koşulan yer: çim şeridi, toprak, ardından piksel piksel sayfa rengine dağılan kum. */
export function meadow(c: Ctx, W: number, gy: number, H: number, u: number, pal: ScenePal, off = 0) {
  const s = Math.max(3, u), deep = H - gy, soil = Math.round((deep * 0.16) / s) * s;
  c.fillStyle = pal.bg; c.fillRect(0, gy, W, deep);
  c.fillStyle = pal.ground; c.fillRect(0, gy, W, soil);
  // Toprağın alt kenarı düz çizgi değil: dört sırada seyrelir.
  const n = Math.ceil(W / s) + 1, o = Math.floor(off / s), fx = -(off - o * s);
  for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) if (hsh(i + o, 80 + j) > (j + 1) / 6) c.fillRect(Math.round(fx + i * s), gy + soil + j * s, s + 0.5, s);
  c.fillStyle = mix(pal.ground, pal.fg, 0.22);
  for (let i = 0; i < n; i++) if (hsh(i + o, 90) > 0.9) c.fillRect(Math.round(fx + i * s), gy + Math.round(s * (1.6 + hsh(i + o, 91) * 2.4)), s * 2, Math.ceil(s / 2));
  c.fillStyle = pal.tree;
  c.fillRect(0, gy - Math.round(s * 0.4), W, Math.round(s * 1.4));
  for (let i = 0; i < n; i++) { const g = hsh(i + o, 92); if (g > 0.45) c.fillRect(Math.round(fx + i * s), gy - Math.round(s * (g > 0.85 ? 1.6 : 1)), s, s * 2); if (g < 0.35) c.fillRect(Math.round(fx + i * s), gy + s - 1, s, Math.round(s * 0.8)); }
}
