/**
 * Koyu görünümün manzarası: yağmurlu, rüzgârlı bir dağ ormanı. Kat kat çamlar, dönen rüzgâr gülleri, penceresi yanan
 * bir ev, aralarda kızaran ağaçlar, yerde birikmiş yapraklar. Yaz kıyısıyla (summer.ts) hiçbir parçası ortak değildir.
 */
import { drawFog, pineRidge } from "./draw";
import type { ScenePal } from "./palette";
import { crest, hill, type View } from "./summer";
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
/** Rengi 16'lık basamağa yuvarlar: hava değişirken gölge kare kare kayar, her karede yeni kopya çizilmesin. */
const step = (hex: string) => "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) / 16) * 16).toString(16).padStart(2, "0")).join("");
/** Parçayı bir kez küçük tuvale çizer, sonra kopyalar. dark: geceye ne kadar karıştığı (0–1); glow: karışmayan harf. Ay sağdadır, ışık sağdan vurur. */
function put(c: Ctx, id: string, rows: readonly string[], col: Record<string, string>, x: number, base: number, p: number, dark: number, shade: string, glow = "") {
  shade = step(shade);
  const key = [id, p, dark, shade].join("|");
  let s = cache.get(key);
  if (!s) {
    s = document.createElement("canvas"); s.width = rows[0]!.length * p; s.height = rows.length * p;
    const k = s.getContext("2d")!;
    rows.forEach((row, y) => [...row].forEach((ch, i) => { if (ch !== ".") { k.fillStyle = ch === glow ? col[ch]! : mix(col[ch]!, shade, dark); k.fillRect(i * p, y * p, p, p); } }));
    if (cache.size > 400) cache.clear();
    cache.set(key, s);
  }
  c.drawImage(s, Math.round(x - s.width / 2), Math.round(base - s.height));
}
const mirror = (rows: readonly string[]) => rows.map((r) => [...r].reverse().join(""));
const CROWNS = TREES.map(mirror);
export function autumnTree(c: Ctx, x: number, base: number, p: number, v: number, dark: number, shade: string) {
  const kind = v % 7 === 6 ? 2 : v % 2, g = LEAVES[v % 3]!;
  put(c, `guz${kind}|${v % 3}`, CROWNS[kind]!, { a: g[0], o: g[1], r: g[2], t: "#5b3a2a" }, x, base + p, p, dark, shade);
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

/* ---- Çam ---- */
const GREENS = [["#7fc0a0", "#3f8577", "#215450"], ["#6fb0a4", "#35766f", "#1b4a4c"], ["#93bd86", "#4c8264", "#275246"]] as const;
/** Katlı çam, satır satır: her kat aşağı doğru açılır, altı tırtıklı biter; kat diplerine gölge düşer. */
function pineRows(w: number, h: number, tiers: number): string[] {
  const mid = (w - 1) / 2, crown = h - 3, rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    const k = Math.min(tiers - 1, Math.floor((y / crown) * tiers)), from = (k * crown) / tiers, f = (y - from) / (crown / tiers), end = y + 1 >= ((k + 1) * crown) / tiers;
    const half = y >= crown ? 0.6 : Math.max(0.4, mid * ((k * 0.62 + f * 1.05) / (tiers * 0.62 + 0.43)) + 0.3);
    for (let x = 0; x < w; x++) {
      const d = x - mid, a = Math.abs(d);
      if (a > half || (end && y < crown && a > 1 && (x + k) % 2 === 0)) row += ".";
      else if (y >= crown) row += "t";
      else row += (k > 0 && f < 0.3) || d < -half * 0.35 ? "r" : d > half * 0.3 ? "a" : "o";
    }
    rows.push(row);
  }
  return rows;
}
const PINES = [pineRows(11, 22, 4), pineRows(9, 17, 3), pineRows(13, 19, 4), pineRows(7, 12, 3)];
export function pineTree(c: Ctx, x: number, base: number, p: number, v: number, dark: number, shade: string) {
  const g = GREENS[v % 3]!;
  put(c, `cam${v % 4}|${v % 3}`, PINES[v % 4]!, { a: g[0], o: g[1], r: g[2], t: "#4a3a34" }, x, base, p, dark, shade);
}

/* ---- Ormandaki ev: penceresi yanar, bacası tüter ---- */
const CABIN = ["..........kk....", "......rr..kk....", "....rrrrrrkk....", "..rrrrrrrrrrr...", "rrrrrrrrrrrrrrr.", "RRRRRRRRRRRRRRR.", ".lmlmlmlmlmlml..", ".lggglldddlggg..", ".mgggmmdddmggg..", ".lggglldddlggg..", ".mmmmmmdddmmmm..", ".llllllddddlll.."];
function cabin(c: Ctx, x: number, base: number, p: number, t: number, pal: ScenePal, shade: string, smoke: string) {
  put(c, "ev", CABIN, { r: "#8a4a34", R: "#5d3024", k: "#6c5a58", l: "#8b6242", m: "#6f4c34", g: pal.ember, d: "#3c261e" }, x, base, p, 0.22, shade, "g");
  const cx = x + p * 3, top = base - p * 12;
  c.fillStyle = smoke;
  for (let i = 0; i < 7; i++) { const a = (t * 0.22 + i / 7) % 1, s = Math.round(p * (1 + a * 2.2)); c.globalAlpha = 0.5 * (1 - a); c.fillRect(Math.round(cx - a * p * 16 + Math.sin(t + i * 2) * p), Math.round(top - a * p * 15), s, s); }
  // Pencereden yere düşen ışık
  c.fillStyle = pal.ember; c.globalAlpha = 0.13; c.fillRect(Math.round(x - p * 8), Math.round(base - p * 0.5), p * 15, p); c.fillRect(Math.round(x - p * 6.5), Math.round(base + p * 0.5), p * 12, p); c.globalAlpha = 1;
}
function fence(c: Ctx, x: number, top: (x: number) => number, p: number, n: number, color: string) {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) { const px = x + i * p * 6, y = top(px); c.fillRect(Math.round(px), Math.round(y - p * 4), p, p * 5); if (i < n - 1) for (const r of [3, 1.4]) c.fillRect(Math.round(px), Math.round(Math.min(y, top(px + p * 6)) - p * r), p * 6, Math.max(2, Math.round(p * 0.6))); }
}

/** Yamacın ay vuran kenarı ve otları: düz renk blok gibi durmasın. */
function turf(c: Ctx, W: number, gy: number, top: (x: number) => number, px: number, off: number, seed: number, rim: string, blade: string) {
  const s = Math.max(2, Math.round(px / 3)), i0 = Math.floor(off / px);
  for (let k = i0; k * px - off < W; k++) {
    const x = Math.round(k * px - off), y = top(x + 1);
    c.fillStyle = rim; c.fillRect(x, y, px + 1, s);
    if (hsh(k, seed + 80) > 0.5) c.fillRect(x + Math.round(hsh(k, seed + 81) * (px - s)), y - s, s, s);
    c.fillStyle = blade;
    for (let z = px, j = 0; z < gy - y - s; z += px * 1.4, j++) if (hsh(k + j * 7, seed + 82) > 0.72) { const bx = x + Math.round(hsh(k + j, seed + 83) * (px - s)); c.fillRect(bx, Math.round(y + z), s, s); c.fillRect(bx + s, Math.round(y + z - s), s, s); }
  }
}

/**
 * Arkadan öne: dağ, sisli uzak çamlar, rüzgâr gülleri, üç sıra orman. accent: ormandaki sonbahar ağacının payı (0–1).
 * spin: kanatların açısı (rad), rüzgârla hızlanır. board: takım panosu, arkada gül çizilmez ki takımlarınkiyle karışmasın.
 */
export function autumnRidge(c: Ctx, v: View, hz: number, spin: number, board: boolean, accent: number) {
  const { W, H, gy, px, t, off, pal, w } = v, fog = mix(pal.fog, w.low, 0.3), mist = clamp(w.cloud);
  const pz = clamp(Math.round(W / 84), 9, 20), cell = Math.max(4, Math.round(H / 105)), p = Math.max(2, Math.round(H / 300));
  hill(c, W, hz + 2, H * 0.17, mix(w.mid, w.low, 0.22), 23, px, W * 0.42, off * 0.15, 0.2);
  pineRidge(c, W, hz, H * 0.12, mix(w.mid, fog, 0.3), 3, pz, off * 0.3);
  c.globalAlpha = 0.6; drawFog(c, W, hz - H * 0.16, H * 0.21, pal, 0.4 + mist * 0.5, cell, 1, t * 14 + off * 0.2); c.globalAlpha = 1;

  // rise/low: yamacın en yüksek ve en alçak yeri; size: ağaç pikseli; every: ağaç aralığı; gaps: boş yer payı; dark: geceye karışma
  const rows = [
    { rise: 0.245, low: 0.74, seed: 61, wave: 0.42, slide: 0.7, lift: 0.6, size: 1, every: 5, gaps: 0.06, dark: 0.66 },
    { rise: 0.165, low: 0.5, seed: 33, wave: 0.34, slide: 1, lift: 0.4, size: 1.5, every: 7, gaps: 0.24, dark: 0.42 },
    { rise: 0.08, low: 0.35, seed: 45, wave: 0.26, slide: 1.6, lift: 0.2, size: 2, every: 14, gaps: 0.55, dark: 0.26 },
  ];
  // Evin önü ve çevresi açık kalır.
  const homeGap = Math.max(W * 0.9, H), home = (o: number, k: number) => k * homeGap - o + homeGap * 0.5;
  rows.forEach((r, n) => {
    const o = off * r.slide, h = H * r.rise, land = mix(pal.ground, w.mid, r.lift), shade = mix(land, pal.ground, 0.25), s = Math.max(2, Math.round(p * r.size)), gap = s * r.every, top = crest(gy, h, r.seed, px, W * r.wave, o, r.low);
    if (n === 0 && !board) turbines(c, v, top, o, spin);
    const plant = (k: number, x: number, y: number) => {
      const kind = Math.floor(hsh(k, r.seed + 72) * 84);
      if (hsh(k, r.seed + 73) < accent * (n ? 1 : 0.5)) autumnTree(c, x, y, Math.max(2, Math.round(s * 1.15)), kind, r.dark * 0.8, shade);
      else pineTree(c, x, y, s, kind, r.dark, shade);
    };
    // Sık orman iki sıra dikilir: arkadaki sıra yamacın ardından görünür.
    for (const back of n < 2 ? [1, 0] : [0]) {
      if (!back) { hill(c, W, gy, h, land, r.seed, px, W * r.wave, o, r.low); turf(c, W, gy, top, px, o, r.seed, mix(land, w.low, 0.28), mix(land, mix(GREENS[1][1], w.mid, 0.4), 0.4)); }
      for (let k = Math.floor(o / gap) - 2; k * gap - o < W + gap * 2; k++) {
        const wx = k * gap + (back ? gap / 2 : 0), i = k + back * 4000, clearing = n > 0 && Math.sin(wx / (W * 0.11) + r.seed) > 0.62;
        if (hsh(i, r.seed + 70) < r.gaps || (clearing && hsh(i, r.seed + 74) < 0.85)) continue;
        const x = wx - o + (hsh(i, r.seed + 71) - 0.5) * gap * 0.5, near = n ? Math.abs(((((x - home(off, 0)) % homeGap) + homeGap * 1.5) % homeGap) - homeGap / 2) : Infinity;
        if (near < p * 21) continue;
        const sink = back ? s * 2 : -Math.round(hsh(i, r.seed + 75) * Math.min(h * 0.22, px * 3));
        plant(i, x, top(x) + s - (back ? -sink : sink));
      }
    }
    if (n === 1) for (let k = Math.floor(o / homeGap) - 1; k * homeGap - o < W + homeGap; k++) { const x = home(o, k); cabin(c, x, top(x) + s * 2, Math.max(2, Math.round(p * 1.45)), t, pal, shade, fog); }
    if (n === 2) { const cellW = Math.max(W * 0.55, H * 0.7); for (let k = Math.floor(o / cellW) - 1; k * cellW - o < W + cellW; k++) if (hsh(k, 151) > 0.3) fence(c, k * cellW - o + hsh(k, 152) * cellW * 0.4, top, Math.max(2, Math.round(p)), 5 + Math.floor(hsh(k, 153) * 5), mix("#8b6a50", land, 0.45)); }
    if (n < 2) { c.globalAlpha = 0.16 * (0.5 + mist); drawFog(c, W, gy - h * (n ? 0.62 : 0.72), h * 0.55, pal, 0.5, cell, 4 + n, t * (16 + n * 8) + o); c.globalAlpha = 1; }
  });
}
function turbines(c: Ctx, v: View, top: (x: number) => number, o: number, spin: number) {
  const { W, H, t, pal, w } = v, gap = Math.max(W * 0.16, H * 0.2);
  for (let k = Math.floor(o / gap) - 1; k * gap - o < W + gap; k++) {
    if (hsh(k, 41) >= 0.8) continue;
    // Büyük sahnede yazının arkasına düşenler sise gömülür, üstlerindeki yazı okunur kalır.
    const x = k * gap - o + hsh(k, 42) * gap * 0.55, hide = H > 500 ? (W < 700 ? 1 : 1 - smooth(clamp((x / W - 0.36) / 0.12))) : 0;
    turbine(c, x, top(x) + 4, H * (0.19 + 0.08 * hsh(k, 43)), spin + k * 1.9, mix("#c3d1e6", w.mid, 0.25 + 0.5 * hide), hide < 0.5 ? blink(t, k) : 0, pal.ember);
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
