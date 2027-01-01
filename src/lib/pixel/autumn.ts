/**
 * Koyu görünümün manzarası: rüzgârlı, yağmurlu bir sonbahar sırtı. Arkada çamlar ve dönen rüzgâr gülleri, önde
 * kızaran ağaçlar, yerde birikmiş yapraklar. Yaz kıyısıyla (summer.ts) hiçbir parçası ortak değildir.
 */
import { drawFog, pineRidge } from "./draw";
import type { ScenePal } from "./palette";
import { hill, crest, type View } from "./summer";
import { clamp, hsh, mix, smooth } from "./util";

type Ctx = CanvasRenderingContext2D;

// a ışık alan yaprak · o orta · r gölge · t gövde ve dal
const TREES: readonly (readonly string[])[] = [
  ["....aaa......", "..aaaaooo....", ".aaoaaoooor..", ".aaaaooaoorr.", "aaoaoooooorr.", "aaaooaooorrrr", ".aoooooroorr.", ".ooortoorrr..", "..rr.tr.trr..", "....rttrt....", ".....ttt.....", "......tt.....", "......t......", "......t......", ".....ttt....."],
  ["...aa...", "..aaoo..", "..aaoo..", ".aaooor.", ".aaooor.", "aaoooorr", "aaoaoorr", "aaooorrr", ".aooorr.", ".oooorr.", "..ootr..", "...tt...", "...tt...", "...tt..."],
  // Yapraklarının çoğunu dökmüş ağaç
  [".a...t...o..", "..t..t..t.a.", "...t.t.t....", "a...ttt..t.o", ".t...t..t...", "..tt.t.t.r..", "....ttt.....", ".....t......", ".....t......", ".....t......", ".....t......", "....ttt....."],
];
const LEAVES = [["#ffc857", "#e08a32", "#a8501f"], ["#ee8a34", "#c9531f", "#84301a"], ["#f2d06b", "#cf9a3a", "#8d5f26"]] as const;

const cache = new Map<string, HTMLCanvasElement>();
/** dark: 0–1, ağacın geceye ne kadar karıştığı. */
export function autumnTree(c: Ctx, x: number, base: number, p: number, v: number, dark: number, shade: string) {
  const kind = v % 7 === 6 ? 2 : v % 2, tone = LEAVES[v % 3]!, key = [kind, v % 3, p, dark, shade].join("|");
  let s = cache.get(key);
  if (!s) {
    const rows = TREES[kind]!, col: Record<string, string> = { a: mix(tone[0], shade, dark), o: mix(tone[1], shade, dark), r: mix(tone[2], shade, dark), t: mix("#5b3a2a", shade, dark) };
    s = document.createElement("canvas"); s.width = rows[0]!.length * p; s.height = rows.length * p;
    const k = s.getContext("2d")!;
    rows.forEach((row, y) => [...row].forEach((ch, i) => { if (ch !== ".") { k.fillStyle = col[ch]!; k.fillRect(i * p, y * p, p, p); } }));
    if (cache.size > 90) cache.clear();
    cache.set(key, s);
  }
  c.drawImage(s, Math.round(x - s.width / 2), Math.round(base - s.height + p));
}

/** Rüzgâr gülü. lamp: göbekteki uyarı ışığı (0–1). */
export function turbine(c: Ctx, x: number, base: number, h: number, ang: number, color: string, lamp = 0, ember = "#ffc857") {
  const p = Math.max(2, Math.round(h / 40)), hub = base - h, L = h * 0.55, n = Math.round(L / p);
  c.fillStyle = color;
  c.fillRect(Math.round(x - p / 2), Math.round(hub), p, Math.ceil(h)); c.fillRect(Math.round(x - p), Math.round(base - h * 0.45), p * 2, Math.ceil(h * 0.45));
  for (let b = 0; b < 3; b++) {
    const a = ang + (b * 2 * Math.PI) / 3;
    for (let s = 1; s <= n; s++) { const w = Math.max(1, Math.round(p * (1.5 - s / n))); c.fillRect(Math.round(x + Math.cos(a) * s * p - w / 2), Math.round(hub + Math.sin(a) * s * p - w / 2), w, w); }
  }
  c.fillRect(Math.round(x - p), Math.round(hub - p), p * 2, p * 2);
  if (lamp > 0) { c.fillStyle = ember; c.globalAlpha = lamp; c.fillRect(Math.round(x - p), Math.round(hub - p), p * 2, p * 2); c.globalAlpha = lamp * 0.25; c.fillRect(Math.round(x - p * 3), Math.round(hub - p * 3), p * 6, p * 6); c.globalAlpha = 1; }
}
const blink = (t: number, k: number) => (Math.sin(t * 2.2 + k * 1.7) > 0.55 ? 0.9 : 0);

/** spin: kanatların açısı (rad), rüzgârla hızlanır. board: takım panosu, arkada gül çizilmez ki takımlarınkiyle karışmasın. */
export function autumnRidge(c: Ctx, v: View, hz: number, spin: number, board: boolean) {
  const { W, H, gy, px, t, off, pal, w } = v, fog = mix(pal.fog, w.low, 0.3), mist = clamp(w.cloud);
  const pz = clamp(Math.round(W / 84), 9, 20), cell = Math.max(4, Math.round(H / 105)), p = Math.max(2, Math.round(H / 230));
  pineRidge(c, W, hz, H * 0.12, mix(w.mid, fog, 0.38), 3, pz, off * 0.3);
  c.globalAlpha = 0.6; drawFog(c, W, hz - H * 0.16, H * 0.21, pal, 0.4 + mist * 0.5, cell, 1, t * 14 + off * 0.2); c.globalAlpha = 1;
  if (!board) {
    const gap = Math.max(W * 0.16, H * 0.2), o = off * 0.5;
    for (let k = Math.floor(o / gap) - 1; k * gap - o < W + gap; k++) {
      if (hsh(k, 41) >= 0.8) continue;
      // Büyük sahnede yazının arkasına düşenler sise gömülür, üstlerindeki yazı okunur kalır.
      const x = k * gap - o + hsh(k, 42) * gap * 0.55, hide = H > 500 ? (W < 700 ? 1 : 1 - smooth(clamp((x / W - 0.36) / 0.12))) : 0;
      turbine(c, x, hz + H * 0.02, H * (0.19 + 0.08 * hsh(k, 43)), spin + k * 1.9, mix("#c3d1e6", w.mid, 0.25 + 0.5 * hide), hide < 0.5 ? blink(t, k) : 0, pal.ember);
    }
  }
  pineRidge(c, W, hz + 2, H * 0.07, mix(pal.ground, w.mid, 0.55), 5, Math.round(pz * 0.85), off * 0.6);
  c.fillStyle = mix(pal.ground, w.mid, 0.72); c.fillRect(0, hz, W, gy - hz);

  // Vadi: geride soluk, önde daha canlı iki sıra sonbahar ağacı.
  for (const [n, rise, low, seed, wave, slide, size, gapK, dark, lift] of [[0, 0.15, 0.55, 33, 0.32, 1, 1, 15, 0.42, 0.5], [1, 0.085, 0.3, 45, 0.26, 1.6, 1.6, 17, 0.2, 0.28]] as const) {
    const o = off * slide, h = H * rise, land = mix(pal.ground, w.mid, lift), s = Math.max(2, Math.round(p * size)), gap = s * gapK, top = crest(gy, h, seed, px, W * wave, o, low);
    hill(c, W, gy, h, land, seed, px, W * wave, o, low);
    for (let k = Math.floor(o / gap) - 1; k * gap - o < W + gap; k++) {
      if (hsh(k, seed + 70) < (n ? 0.42 : 0.3)) continue;
      const x = k * gap - o + hsh(k, seed + 71) * gap * 0.5;
      autumnTree(c, x, top(x) + s, s, Math.floor(hsh(k, seed + 72) * 42), dark, land);
    }
    c.globalAlpha = (n ? 0.1 : 0.3) * (0.4 + mist); drawFog(c, W, gy - h * 0.9, h, pal, 0.55, cell, 4 + n, t * (18 + n * 10) + o); c.globalAlpha = 1;
  }
}

/** Yol kenarına birikmiş yapraklar; koştukça geride kalır. */
export function litter(c: Ctx, W: number, gy: number, deep: number, u: number, run: number, pal: ScenePal) {
  const s = Math.max(2, Math.round(u * 0.7)), gap = s * 5, i0 = Math.floor(run / gap);
  for (let k = i0 - 1; k * gap - run < W + gap; k++) {
    if (hsh(k, 141) < 0.45) continue;
    const d = hsh(k, 142) ** 2, x = k * gap - run + hsh(k, 143) * gap;
    c.fillStyle = mix(pal.leaf[Math.floor(hsh(k, 144) * 3)]!, pal.ground, 0.15 + d * 0.5);
    c.fillRect(Math.round(x), Math.round(gy - s + d * deep * 0.3), s * (hsh(k, 145) > 0.5 ? 2 : 1), s);
  }
}
