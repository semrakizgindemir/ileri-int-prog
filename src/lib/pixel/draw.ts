/** Piksel sahne çizimleri (yalnızca tarayıcıda): dinozor, ağaçlar, sis, çam tepeleri, yağmur, yaprak. */
import { type ScenePal } from "./palette";
import { clamp, hsh, mix } from "./util";

type Ctx = CanvasRenderingContext2D;

/* ---- Yandan Chrome dinozoru (afişteki karakter), sağa bakar ---- */
const SIDE_CLOSED = ["........##########..", "........############", "........##e#########", "........############", "........############", "........############", "........#######.....", "........#######.....", "#.......#########...", "#.....############..", "##....#############.", "###..##############.", "####################", ".###################", "..##################", "...#################", "....################", ".....##############.", "......############.."];
const SIDE_OPEN = SIDE_CLOSED.slice();
SIDE_OPEN[5] = "........#######tmtmt"; SIDE_OPEN[6] = "........#######mtmtm"; SIDE_OPEN[7] = "........############";
const SIDE_LEG_A = [".......###..###.....", ".......###..###.....", ".......###..........", ".......######......."];
const SIDE_LEG_B = [".......###..###.....", ".......###..###.....", "............###.....", "............######.."];
export const SIDE_W = 20, SIDE_TOTAL = 23;

export type DinoOpts = { cx: number; feetY: number; u: number; step?: number; open?: number; pal: ScenePal; fog?: number; bob?: number };

export function drawDino(c: Ctx, o: DinoOpts) {
  const { cx, feetY, u, pal } = o, step = o.step ?? 0, fog = o.fog ?? 0, open = (o.open ?? 0) > 0.3;
  const rows = open ? SIDE_OPEN : SIDE_CLOSED, legs = Math.floor(step * 2) % 2 === 0 ? SIDE_LEG_A : SIDE_LEG_B;
  const bob = -(o.bob ?? 1) * Math.abs(Math.sin(step * Math.PI)) * 0.6;
  const top = feetY - SIDE_TOTAL * u + bob * u, x0 = cx - (SIDE_W / 2) * u;
  const body = mix(pal.day ? "#ffffff" : pal.fg, pal.fog, fog);
  const col: Record<string, string> = { "#": body, e: mix(pal.day ? pal.ink : pal.ember, pal.fog, fog * 0.6), m: "#14030a", t: body };
  const outline = pal.ink;
  const all = [...rows, ...legs];
  for (const pass of u >= 2 ? [1, 0] : [0]) {
    const e = pass ? Math.max(0.5, u * 0.55) : 0;
    for (let y = 0; y < all.length; y++) for (let x = 0; x < SIDE_W; x++) {
      const ch = all[y]![x]!; if (ch === ".") continue;
      const xa = Math.round(x0 + x * u - e), ya = Math.round(top + y * u - e), xb = Math.round(x0 + (x + 1) * u + e), yb = Math.round(top + (y + 1) * u + e);
      c.fillStyle = pass ? outline : col[ch] ?? body; c.fillRect(xa, ya, xb - xa, yb - ya);
    }
  }
}

/* ---- Ağaçlar (engel) ---- */
export const TREES = {
  pine: [["..#..", "..#..", ".###.", ".###.", "#####", ".###.", "#####", "..#..", "..#..", "..#.."],
    ["....#....", "....#....", "...###...", "...###...", "..#####..", "...###...", "..#####..", ".#######.", "..#####..", ".#######.", "#########", "....#....", "....#....", "....#....", "....#....", "....#...."]],
  round: [["..####..", ".######.", "########", "########", "########", ".######.", "...##...", "...##...", "...##...", "...##..."],
    ["...####...", "..######..", ".########.", "##########", "##########", "##########", ".########.", "..######..", "....##....", "....##....", "....##....", "....##....", "....##....", "....##....", "....##...."]],
  // Sonbahar ağacı: a, o, r = ışıktan gölgeye yaprak, t = gövde
  maple: [["..aa.oo.", ".aaaooo.", "aaoaoooo", "aaaooorr", ".aaotorr", "..attrr.", "...tt...", "...tt...", "...tt...", "..tttt.."],
    ["...aa.oo..", "..aaaaooo.", ".aaoaooooo", "aaaaoooorr", "aaoaootoor", ".aaoottorr", "..aotoorr.", ".aaoottrrr", "aaoooottrr", ".ooo.ttrr.", "..o..tt...", "....ttt...", "....tt....", "....tt....", "....tt....", "...tttt..."]],
  // Ayçiçeği: y = taç yaprak, b = göbek, # = sap ve yaprak
  flower: [["..yyy..", ".yybyy.", "yybbbyy", "yybbbyy", ".yybyy.", "..yyy..", "...#...", ".#.#...", ".###.#.", "...###.", "...#..."],
    ["...yyy...", ".yyyyyyy.", ".yybbbyy.", "yybbbbbyy", "yybbbbbyy", "yybbbbbyy", ".yybbbyy.", ".yyyyyyy.", "...yyy...", "....#....", "....#....", ".##.#....", "..###.##.", "....###..", "....#....", "....#...."]],
} as const;
const PETAL: Record<string, string> = { y: "#ffc43d", b: "#7a4520", a: "#ffc857", o: "#e8892d", r: "#b5501f", t: "#7d5238" };
/** grove: gecenin ağacını sayfa seçebilir (ana sayfada çam); gündüz her yerde ayçiçeği. */
export const treeSet = (pal: ScenePal, grove?: ScenePal["trees"]) => TREES[pal.day ? pal.trees : grove ?? pal.trees];

export function sprite(c: Ctx, rows: readonly string[], x: number, bottom: number, u: number, col: string, outline: string) {
  const top = bottom - rows.length * u;
  for (const pass of [1, 0]) {
    const e = pass ? Math.max(0.5, u * 0.45) : 0;
    for (let y = 0; y < rows.length; y++) for (let k = 0; k < rows[y]!.length; k++) {
      if (rows[y]![k] === ".") continue;
      const xa = Math.round(x + k * u - e), ya = Math.round(top + y * u - e), xb = Math.round(x + (k + 1) * u + e), yb = Math.round(top + (y + 1) * u + e);
      c.fillStyle = pass ? outline : PETAL[rows[y]![k]!] ?? col; c.fillRect(xa, ya, xb - xa, yb - ya);
    }
  }
}

/* ---- Bayer dither'lı sis ---- */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const fogCache = new Map<string, HTMLCanvasElement>();
function fogLayer(Wd: number, hgt: number, color: string, dens: number, px: number, seed: number) {
  const key = [Wd, hgt, color, dens, px, seed].join("|");
  const hit = fogCache.get(key); if (hit) return hit;
  const cols = Math.ceil(Wd / px / 8) * 8, rows = Math.max(1, Math.ceil(hgt / px)), cv = document.createElement("canvas");
  cv.width = cols * px; cv.height = rows * px;
  const c = cv.getContext("2d")!, m = cols / 8; c.fillStyle = color;
  const vn = (x: number, y: number) => {
    const gx = x / 8, ix = Math.floor(gx), fx = gx - ix, gy = y / 4, iy = Math.floor(gy), fy = gy - iy;
    const h = (i: number, j: number) => hsh((((i % m) + m) % m) + j * 977, seed), sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
  };
  for (let j = 0; j < rows; j++) {
    const prof = Math.sin((Math.PI * (j + 0.5)) / rows);
    for (let i = 0; i < cols; i++) if (BAYER[(j % 4) * 4 + (i % 4)]! / 16 < dens * prof * (0.35 + 0.9 * vn(i, j))) c.fillRect(i * px, j * px, px, px);
  }
  if (fogCache.size > 40) for (const k of [...fogCache.keys()].slice(0, 20)) fogCache.delete(k);
  fogCache.set(key, cv);
  return cv;
}
export function drawFog(c: Ctx, Wd: number, y: number, hgt: number, pal: ScenePal, dens: number, px: number, seed: number, off: number) {
  const l = fogLayer(Wd, hgt, pal.fog, dens, px, seed), lw = l.width, x0 = -(((off % lw) + lw) % lw);
  for (let x = x0; x < Wd; x += lw) c.drawImage(l, Math.round(x), Math.round(y));
}

/* ---- Çam tepeleri, yağmur, yaprak ---- */
export function pineRidge(c: Ctx, Wd: number, base: number, hmax: number, color: string, seed: number, sz: number, off: number) {
  c.fillStyle = color; const i0 = Math.floor(off / sz), x0 = -(off - i0 * sz) - sz;
  for (let k = 0; x0 + k * sz < Wd + sz * 2; k++) {
    const i = i0 + k; if (hsh(i, seed) < 0.1) continue;
    const h = hmax * (0.4 + 0.6 * hsh(i, seed + 1)), cx = x0 + k * sz + sz / 2, lw = sz * (1 + 0.5 * hsh(i, seed + 2)), n = 5, lh = (h * 0.85) / n;
    c.fillRect(Math.round(cx - sz * 0.07), Math.round(base - h * 0.2), Math.max(2, Math.round(sz * 0.14)), Math.ceil(h * 0.2) + 1);
    for (let l = 0; l < n; l++) { const w = lw * (0.28 + (0.72 * (l + 1)) / n); c.fillRect(Math.round(cx - w / 2), Math.round(base - h + l * lh), Math.round(w), Math.ceil(lh) + 1); }
  }
  c.fillRect(0, Math.round(base - 3), Wd, 4);
}
export function rain(c: Ctx, Wd: number, Hd: number, t: number, amt: number, color: string) {
  if (amt <= 0) return;
  const n = Math.round((80 + Wd * 0.05) * amt), len = Math.max(3, Math.round(Hd / 220)); c.fillStyle = color; c.globalAlpha = 0.3 + 0.3 * amt;
  for (let i = 0; i < n; i++) {
    const sp = Hd * (0.9 + hsh(i, 3) * 0.5), y = ((hsh(i, 2) * Hd * 1.2 + t * sp) % (Hd * 1.2)) - Hd * 0.1;
    const x = (((hsh(i, 1) * (Wd + Hd * 0.3) - y * 0.25) % Wd) + Wd) % Wd;
    for (let k = 0; k < 3; k++) c.fillRect(Math.round(x - k * 2), Math.round(y + k * len), 2, len);
  }
  c.globalAlpha = 1;
}
/** Yere düşen damlalar: zemin çizgisinde ve önünde kısa sıçramalar. */
export function splashes(c: Ctx, Wd: number, gy: number, Hd: number, t: number, amt: number, u: number, color: string) {
  const n = Math.round((Wd / 26) * amt), s = Math.max(2, Math.round(u * 0.55)); c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const k = t * (1.6 + hsh(i, 131)) + hsh(i, 132), age = k % 1, turn = Math.floor(k), x = hsh(i + turn * 97, 133) * Wd, y = gy + hsh(i + turn * 53, 134) ** 2 * (Hd - gy) * 0.8, r = Math.round(age * 2.4) * s;
    if (age > 0.6) continue;
    c.globalAlpha = 0.55 * (1 - age / 0.6); c.fillRect(Math.round(x - r - s), Math.round(y - r * 0.7), s, s); c.fillRect(Math.round(x + r), Math.round(y - r * 0.7), s, s);
  }
  c.globalAlpha = 1;
}
export function leaves(c: Ctx, Wd: number, Hd: number, t: number, amt: number, cols: readonly string[], speed: number, size = 3) {
  const n = Math.round(46 * amt), span = Wd * 1.3;
  for (let i = 0; i < n; i++) {
    const sz = hsh(i, 5) < 0.5 ? size : size + 1, turn = size > 3 && Math.sin(t * (3 + hsh(i, 8) * 4) + i) > 0; // büyük yaprak döne döne uçar
    const x = ((((hsh(i, 1) * span - t * speed * (0.6 + hsh(i, 2) * 0.8)) % span) + span) % span) - Wd * 0.15;
    const y = ((hsh(i, 3) * Hd + t * Hd * (0.04 + 0.05 * hsh(i, 6))) % Hd) + Math.sin(t * 1.4 + i) * Hd * 0.015;
    c.fillStyle = cols[i % 3]!; c.globalAlpha = 0.9; c.fillRect(Math.round(x), Math.round(y), sz, sz);
    if (hsh(i, 7) < (size > 3 ? 0.8 : 0.4)) c.fillRect(Math.round(x) + sz, Math.round(y) + (turn ? -sz : sz), sz - 1, sz - 1);
  }
  c.globalAlpha = 1;
}
export { clamp };
