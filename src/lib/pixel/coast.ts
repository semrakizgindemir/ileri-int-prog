/**
 * Balıkesir'in yazlık kıyısı: Ayvalık'ın taş evleri, Cunda'nın yel değirmeni, körfezde yelkenliler ve balıkçı
 * tekneleri, kumsalda şemsiyeler. Gündüz ve gece aynı parçalar; gece pencereler yanar.
 */
import type { ScenePal } from "./palette";
import { hsh, mix } from "./util";

type Ctx = CanvasRenderingContext2D;
type Rows = readonly string[];

// r çatı · c külah · o silme · w duvar · g pencere · d kapı · n direk · s yelken · h küpeşte · b gövde · y şemsiye · f bayrak
const HOUSES: readonly Rows[] = [
  ["......r......", "....rrrrr....", "..rrrrrrrrr..", "rrrrrrrrrrrrr", ".ooooooooooo.", ".wwwwwwwwwww.", ".wggwgggwggw.", ".wggwgggwggw.", ".wggwgggwggw.", ".wwwwwwwwwww.", ".ooooooooooo.", ".wwwwwwwwwww.", ".wggwdddwggw.", ".wggwdddwggw.", ".wwwwdddwwww.", ".wwwwdddwwww."],
  ["..rrrrrrr..", "rrrrrrrrrrr", ".wwwwwwwww.", ".wggwwwggw.", ".wggwwwggw.", ".wwwwwwwww.", ".ooooooooo.", ".wwwwwwwww.", ".wggwddwww.", ".wggwddwww.", ".wwwwddwww."],
  ["....r....", "..rrrrr..", "rrrrrrrrr", ".ooooooo.", ".wwwwwww.", ".wgwwwgw.", ".wgwwwgw.", ".wwwwwww.", ".ooooooo.", ".wwwwwww.", ".wgwwwgw.", ".wgwwwgw.", ".wwwwwww.", ".wwdddww.", ".wwdddww.", ".wwdddww."],
];
const MILL: Rows = ["......cc......", ".....cccc.....", "....cccccc....", "...cccccccc...", "..cccccccccc..", "...wwwwwwww...", "...wwwggwww...", "...wwwggwww...", "...wwwwwwww...", "..wwwwwwwwww..", "..wwwwwwwwww..", "..wwwwwwggww..", "..wwwwwwggww..", "..wwwwwwwwww..", ".wwwwwwwwwwww.", ".wwwwwddwwwww.", ".wwwwwddwwwww.", ".wwwwwddwwwww."];
const SAIL: Rows = [".......n.......", "......sn.......", ".....ssn.s.....", "....sssn.ss....", "....sssn.ss....", "...ssssn.sss...", "..sssssn.sss...", "..sssssn.ssss..", ".ssssssn.ssss..", ".......n.......", ".hhhhhhhhhhhhh.", "..bbbbbbbbbbb..", "...bbbbbbbbb..."];
const FURLED: Rows = [".......nfff....", ".......nfff....", ".......n.......", ".......n.......", ".......n.......", ".......n.......", ".......n.......", ".......n.......", ".ssssssn.......", ".......n.......", ".hhhhhhhhhhhhh.", "..bbbbbbbbbbb..", "...bbbbbbbbb..."];
const FISHER: Rows = ["....n..........", "....n..rrrrr...", "....n..ogogo...", "....n..ooooo..h", "hh..n..ooooo.hh", "hhhhhhhhhhhhhhh", ".bbbbbbbbbbbbb.", "..bbbbbbbbbbb.."];
const PARASOL: Rows = ["....o....", "..yyoyy..", ".yyoooyy.", "yyyoooyyy", "....n....", "....n....", "....n....", "....n.lll", "...lllll."];

const WALLS = ["#f0c9a8", "#f6e3b4", "#fbf4e6", "#b9d3dc", "#e9b59c"], HULLS = ["#2f6f9f", "#c8452a", "#2c8a7a"], CLOTH = ["#e2552f", "#2f7fa0", "#ffb52e"];
const DAY: Record<string, string> = { r: "#c5573a", c: "#8d5c46", o: "#fffaf0", g: "#3f7488", d: "#7a4a2c", n: "#6d4a33", s: "#ffffff", h: "#fffaf0", l: "#fffaf0", f: "#e2552f" };

/** Renkler: gündüz olduğu gibi; gece göğe karışır, pencere ve fener yanar. */
function tone(pal: ScenePal, v: number): Record<string, string> {
  const m: Record<string, string> = { ...DAY, w: WALLS[v % WALLS.length]!, b: HULLS[v % HULLS.length]!, y: CLOTH[v % CLOTH.length]! };
  if (pal.day) return m;
  // Yelken ve küpeşte ay ışığını tutar; duvarlar gecenin mavisine döner ama evlerin rengi seçilir.
  const shade = mix(pal.ground, pal.sky[1], 0.7);
  for (const k of Object.keys(m)) m[k] = k === "s" || k === "h" ? mix(m[k]!, pal.line, 0.35) : mix(m[k]!, shade, k === "w" || k === "o" ? 0.68 : 0.56);
  m.g = pal.ember; m.f = pal.ember;
  return m;
}

// Parçalar bir kez küçük tuvale çizilir, her karede yalnızca kopyalanır.
const cache = new Map<string, HTMLCanvasElement>();
function stamp(id: string, rows: Rows, p: number, pal: ScenePal, v: number, over?: Record<string, string>) {
  const key = [id, p, pal.id, v, JSON.stringify(over ?? 0)].join("|"), hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas"), col = { ...tone(pal, v), ...over };
  cv.width = rows[0]!.length * p; cv.height = rows.length * p;
  const c = cv.getContext("2d")!;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") { c.fillStyle = col[ch] ?? pal.fg; c.fillRect(x * p, y * p, p, p); } }));
  // Duvarın sağ kenarı gölgede: düz renk blok gibi durmasın.
  if (rows === MILL || id.startsWith("ev")) { c.globalCompositeOperation = "source-atop"; c.fillStyle = "rgba(20,41,74,.13)"; c.fillRect(cv.width * 0.66, 0, cv.width, cv.height); }
  if (cache.size > 120) cache.clear();
  cache.set(key, cv);
  return cv;
}
const put = (c: Ctx, s: HTMLCanvasElement, x: number, base: number) => c.drawImage(s, Math.round(x - s.width / 2), Math.round(base - s.height));

/** Yamaca yaslanan mahalle: arkada ikinci sıra, önde birinci sıra. crest(x) o noktadaki zemin yüksekliğidir. */
export function town(c: Ctx, x: number, crest: (x: number) => number, p: number, n: number, seed: number, pal: ScenePal) {
  for (const row of [1, 0]) for (let i = 0; i < n - row; i++) {
    const v = Math.floor(hsh(i + row * 31, seed) * 15), h = HOUSES[v % 3]!, hx = x + (i - (n - 1 - row) / 2) * p * 11.5 + hsh(i, seed + 3) * p * 2;
    put(c, stamp(`ev${v % 3}`, h, p, pal, Math.floor(hsh(i + row * 7, seed + 5) * 5)), hx, crest(hx) + p * 2 - row * p * 8);
  }
}
/** Cunda'daki taş değirmen; altı yelkenli kanat ağır ağır döner. */
export function mill(c: Ctx, x: number, base: number, p: number, angle: number, pal: ScenePal) {
  put(c, stamp("degirmen", MILL, p, pal, 2), x, base + p * 2);
  const hy = base - p * 11.5, col = tone(pal, 0);
  for (let b = 0; b < 6; b++) {
    const a = angle + (b * Math.PI) / 3, cx = Math.cos(a), sy = Math.sin(a);
    for (let s = 1; s <= 10; s++) {
      c.fillStyle = col.n!; c.fillRect(Math.round(x + cx * s * p - p * 0.3), Math.round(hy + sy * s * p - p * 0.3), Math.ceil(p * 0.6), Math.ceil(p * 0.6));
      if (s > 3) { const w = (s - 3) * 0.34; c.fillStyle = col.s!; for (let k = 0.7; k < w + 0.7; k += 0.8) c.fillRect(Math.round(x + (cx * s - sy * k) * p - p / 2), Math.round(hy + (sy * s + cx * k) * p - p / 2), p, p); }
    }
  }
}
/** kind: yelkenli, balıkçı ya da yelkeni inik (bekleyen). Son ikisi değil, yalnızca ilki dalgada belirgin sallanır. */
export function boat(c: Ctx, x: number, water: number, p: number, kind: "sail" | "fisher" | "furled", v: number, t: number, pal: ScenePal, alarm?: string) {
  const bob = Math.round(Math.sin(t * 1.3 + x * 0.02) * p * (kind === "furled" ? 0.3 : 0.7)), rows = kind === "sail" ? SAIL : kind === "fisher" ? FISHER : FURLED;
  const s = stamp(kind, rows, p, pal, v, alarm ? { b: alarm, f: alarm } : undefined);
  put(c, s, x, water + bob);
  if (!pal.day && kind === "fisher") { c.fillStyle = pal.ember; c.globalAlpha = 0.5; for (let i = 1; i < 4; i++) c.fillRect(Math.round(x + p * (1 + Math.sin(t * 2 + i))), Math.round(water + p * i * 1.6), p * 2, Math.max(2, p / 2)); c.globalAlpha = 1; }
  // Su çizgisi: teknenin altında kısa parlak köpük.
  c.globalAlpha = 0.55; c.fillStyle = pal.day ? "#ffffff" : pal.line;
  c.fillRect(Math.round(x - s.width * 0.42), Math.round(water + bob), Math.round(s.width * 0.84), Math.max(2, Math.round(p * 0.5)));
  c.globalAlpha = 1;
}
export const parasol = (c: Ctx, x: number, base: number, p: number, v: number, pal: ScenePal) => put(c, stamp("semsiye", PARASOL, p, pal, v), x, base + p);

/** Parça pikseli: sahne yüksekliğine bağlı. */
export const grain = (H: number) => Math.max(2, Math.round(H / 210));
