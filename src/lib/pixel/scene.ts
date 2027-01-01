/**
 * Tek sahne, üç kullanım: ana sayfa vitrini (6 durak), takım panosu (bayrak = iş) ve organizatör panosu
 * (gündüz tekne, gece rüzgâr gülü = takım). Koşu oyunu da aynı arka planı kullanır (`backdrop` + `front`), geçişte görüntü kesilmez. Yalnızca çizer; ne anlama geldiğini çağıran bileşen verir. Metinler her zaman DOM'dadır.
 */
import { autumnRidge, litter, turbine } from "./autumn";
import { boat, grain } from "./coast";
import { drawDino, leaves, rain, splashes, sprite, treeSet } from "./draw";
import type { ScenePal } from "./palette";
import { clouds, horizon, landscape, meadow } from "./summer";
import { clamp, hsh, mix } from "./util";

export type Weather = { sky: [string, string, string]; mist: number; rain: number; leaf: number; sunX: number; sunY: number; sun: string };

/**
 * Süreç aşamalarıyla aynı sıra (events/progress PHASES). Koyu tema, açılıştaki "Yağmur" sahnesidir: lacivert gök, ufka
 * batan çizgili ay, çam sırtı, noktalı sis, rüzgâr gülleri, sonbahar ağaçları. Aşamadan aşamaya yağmurun şiddeti, yaprak ve ayın yüksekliği değişir.
 * sunY burada ayın merkezinin ufuktan yüksekliğidir (yarıçap cinsinden).
 */
export const WEATHERS: readonly Weather[] = [
  { sky: ["#060b16", "#1a2f52", "#6a88b4"], mist: 0.55, rain: 0.8, leaf: 0.8, sunX: 0.73, sunY: 0.72, sun: "#cfe0f5" },
  { sky: ["#070d1a", "#1e3358", "#7088ae"], mist: 0.5, rain: 0.6, leaf: 1.8, sunX: 0.73, sunY: 0.8, sun: "#dbe4f0" },
  { sky: ["#060b16", "#182c4e", "#5f7ea9"], mist: 0.7, rain: 0.9, leaf: 0.6, sunX: 0.74, sunY: 0.7, sun: "#c3d6ee" },
  { sky: ["#04080f", "#12223e", "#4a678f"], mist: 0.6, rain: 1.5, leaf: 1.3, sunX: 0.75, sunY: 0.62, sun: "#b7cbe6" },
  { sky: ["#070d1a", "#1d3560", "#7c97c2"], mist: 0.45, rain: 0.5, leaf: 1, sunX: 0.72, sunY: 0.9, sun: "#dde9f8" },
  { sky: ["#081022", "#21406f", "#8eabd2"], mist: 0.35, rain: 0.3, leaf: 0.7, sunX: 0.7, sunY: 1.05, sun: "#f2f6fc" },
];
/** Aynı aşamaların yaz karşılığı. mist burada bulut miktarıdır: gün doğumu, sabah, öğleden önce, rüzgârlı öğle, gün batımı, açık hava. */
export const SUMMER: readonly Weather[] = [
  { sky: ["#98cfe9", "#f7e4d2", "#ffcf8f"], mist: 0.35, rain: 0, leaf: 0.1, sunX: 0.8, sunY: 0.5, sun: "#fff4c6" },
  { sky: ["#86c9ea", "#c5e6ec", "#f6efcb"], mist: 0.5, rain: 0, leaf: 0.5, sunX: 0.72, sunY: 0.38, sun: "#fff4c6" },
  { sky: ["#79c2ec", "#b4dff1", "#e2f3ea"], mist: 0.7, rain: 0, leaf: 0.15, sunX: 0.8, sunY: 0.28, sun: "#fffbe2" },
  { sky: ["#5fb5e8", "#9cd5f2", "#dcf1ee"], mist: 1, rain: 0, leaf: 1, sunX: 0.8, sunY: 0.24, sun: "#fffbe2" },
  { sky: ["#93b7dd", "#ffc9a8", "#ff9a62"], mist: 0.45, rain: 0, leaf: 0.1, sunX: 0.66, sunY: 0.56, sun: "#fff0b0" },
  { sky: ["#6cbfee", "#bde4f2", "#fff0c0"], mist: 0.2, rain: 0, leaf: 0.3, sunX: 0.72, sunY: 0.32, sun: "#ffe487" },
];

/** Panodaki takım. x: 0–1 konum. waiting: yardım bekliyor; gündüz yelkeni iner, gece rüzgâr gülü durur. */
export type Boat = { x: number; waiting: boolean };
export type Flag = { x: number; on: boolean };

/** n öğeyi sahneye eşit aralıkla dağıtır. */
export const spread = (n: number, from: number, to: number): number[] =>
  n <= 1 ? (n === 1 ? [(from + to) / 2] : []) : Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

export class PixelScene {
  W = 0; H = 0; u = 4; gy = 0; time = 0;
  boats: Boat[] = []; flags: Flag[] = []; trees: number[] = [];
  dino = { x: 0.06, target: 0.06, dir: 1, step: 0, hop: 0 };
  /** Gece yoldaki ağacın türü; verilmezse paletinki (sonbahar ağacı). */
  grove?: ScenePal["trees"];
  /** Gece ormanındaki sonbahar ağacı payı (0–1); gerisi çam. */
  accent = 0.55;
  /** Açılışta dev dinozor yerine geçene kadar küçük dinozor çizilmez. */
  hideDino = false;
  /** Manzaranın son kayması (px). Oyundan sahneye, sahneden oyuna buradan devam edilir. */
  off = 0;
  /** Rüzgâr güllerinin açısı: fırtınada hızlanır. */
  private spin = 0;
  private base = 0;
  private stage: number;
  private now: Weather;
  private goal: Weather;

  /** ground: zemin çizgisinin yüksekliği (0–1). still: hareket azaltma açık, geçişler anında olur. */
  constructor(private cv: HTMLCanvasElement, private ctx: CanvasRenderingContext2D, private pal: ScenePal, w: number, private ground: number, public still: boolean) {
    this.stage = w;
    this.goal = this.weather();
    this.now = { ...this.goal, sky: [...this.goal.sky] };
  }

  private weather() { const all = this.pal.day ? SUMMER : WEATHERS, w = all[clamp(Math.round(this.stage), 0, all.length - 1)]!;
    // Lacivert dışındaki gece paletlerinde gök de palete uyar: hava (yağmur, sis, yaprak) aynı kalır, yalnızca renk değişir.
    return this.pal.day || this.pal.id === "yagmur" ? w : { ...w, sky: this.pal.sky, sun: this.pal.sun };
  }
  setWeather(i: number) { this.stage = i; this.goal = this.weather(); }
  /** Açık/koyu görünüm değişti: sahne yeniden kurulmaz, aynı yerden öbür renklere geçer. */
  setPal(pal: ScenePal) { this.pal = pal; this.goal = this.weather(); this.now = { ...this.goal, sky: [...this.goal.sky] }; }
  /** Dinozoru yürütür; jump verilirse yerinde de olsa sevinip zıplar. */
  walkTo(x: number, instant = false) { this.dino.target = x; if (instant || this.still) this.dino.x = x; }
  /** Manzarayı verilen kaymaya sabitler; dinozor yürüdükçe oradan sürer. */
  anchor(off: number) { this.base = off - this.dino.x * this.W * 0.12; }
  hop() { this.dino.hop = 1; }

  measure(): number {
    const W = this.cv.clientWidth, H = this.cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if (this.cv.width !== Math.round(W * d) || this.cv.height !== Math.round(H * d)) { this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); }
    this.W = W; this.H = H; this.gy = Math.round(H * this.ground);
    this.u = H > 500 ? (W < 700 ? 3 : 5) : W < 700 ? 2 : 3;
    return d;
  }

  private blend(k: number) {
    const a = this.now, b = this.goal;
    a.sky = [0, 1, 2].map((i) => mix(a.sky[i]!, b.sky[i]!, k)) as Weather["sky"];
    a.sun = mix(a.sun, b.sun, k);
    for (const key of ["mist", "rain", "leaf", "sunX", "sunY"] as const) a[key] += (b[key] - a[key]) * k;
  }

  /** Gökten zemine arka plan. off: manzaranın, run: zeminin kayması (px). dt = saniye. */
  backdrop(dt: number, off: number, run = 0) {
    const d = this.measure(), { ctx: c, W, H, gy, pal, now: w } = this;
    if (!W) return;
    this.time += dt; this.off = off;
    const t = this.time;
    this.blend(this.still ? 1 : Math.min(1, dt * 1.8));
    c.setTransform(d, 0, 0, d, 0, 0);

    const sky = c.createLinearGradient(0, 0, 0, gy);
    w.sky.forEach((color, i) => sky.addColorStop([0, 0.55, 1][i]!, color));
    c.fillStyle = sky; c.fillRect(0, 0, W, gy);
    // Gece yıldızlar yanıp söner, fırtınada azalır.
    if (!pal.day) for (let i = 0; i < 70; i++) { c.globalAlpha = (0.12 + 0.34 * (0.5 + 0.5 * Math.sin(t * (1 + hsh(i, 6) * 3) + i))) * clamp(1.5 - w.rain, 0.35); c.fillStyle = "#ffffff"; c.fillRect(Math.round(hsh(i, 1) * W), Math.round(hsh(i, 2) * gy * 0.75), 3, 3); }
    c.globalAlpha = 1;

    const phone = W < 700 && H > 500, board = this.boats.length > 0, bay = board && !!pal.day, px = Math.max(4, Math.round(H / 90)), hz = horizon(H, gy, bay);
    // Yağmur bulutları ayın arkasından geçer.
    if (!pal.day) clouds(c, W, gy, t * 1.5, 0.45 + w.rain * 0.4, px, mix(w.sky[0], w.sky[1], 0.85), mix(w.sky[0], w.sky[1], 0.6));
    const R = pal.day ? (phone ? W * 0.1 : H * 0.13) : Math.min(H * (H > 500 ? 0.19 : 0.25), W * 0.25);
    const sx = (phone ? (pal.day ? 0.82 : 0.68) : w.sunX) * W, sy = pal.day ? (phone ? 0.3 : w.sunY) * gy : hz - R * w.sunY, b = pal.day ? px : Math.max(4, Math.round(R / 13));
    for (let y = -R; y <= R; y += b) {
      const row = Math.floor((y + R) / b), top = Math.round(sy + y);
      // Ayın alt yarısı ufka indikçe şerit şerit seyrelir.
      if (top + b > gy || (!pal.day && (top > hz || (y > 0 && row % 4 < Math.floor((y / R) * 3.2))))) continue;
      c.fillStyle = pal.day ? w.sun : mix("#ffffff", w.sun, clamp((y + R) / (2 * R)));
      for (let x = -R; x <= R; x += b) if (Math.hypot(x + b / 2, y + b / 2) <= R) c.fillRect(Math.round(sx + x), top, b + 0.5, b + 0.5);
    }

    const view = { W, H, gy, px, t, off, pal, w: { sky0: w.sky[0], mid: w.sky[1], low: w.sky[2], sun: w.sun, sunX: sx, cloud: w.mist } };
    if (pal.day) {
      landscape(c, view, bay);
      const p = grain(H) + (W > 900 ? 1 : 0);
      this.boats.forEach((b, i) => boat(c, b.x * W, gy - H * (0.035 + 0.05 * (i % 2)), p, b.waiting ? "furled" : "sail", i, t, pal, b.waiting ? "#c8451a" : undefined));
    } else {
      this.spin += dt * (0.5 + w.rain * 0.5 + w.leaf * 0.35);
      autumnRidge(c, view, hz, this.spin, board, this.accent);
      // Takım gülleri öndedir; yardım bekleyeninki durur, rengi döner ve ışığı yanar.
      this.boats.forEach((b, i) => turbine(c, b.x * W, gy + 1, H * (i % 2 ? 0.44 : 0.5), b.waiting ? Math.PI / 2 : this.spin * 1.4 + i * 1.9, b.waiting ? pal.ember : pal.fg, b.waiting ? 0.6 + 0.4 * Math.sin(t * 3) : 0, pal.ember));
    }
    if (pal.day) { meadow(c, W, gy, H, this.u, pal, run); return; }
    c.fillStyle = pal.ground; c.fillRect(0, gy, W, H - gy);
    // Islak yol: gök rengi zemine vurur, aşağı doğru söner.
    const wet = c.createLinearGradient(0, gy, 0, gy + (H - gy) * 0.55); wet.addColorStop(0, mix(pal.ground, w.sky[1], 0.5)); wet.addColorStop(1, pal.ground); c.fillStyle = wet; c.fillRect(0, gy, W, (H - gy) * 0.55);
    c.fillStyle = pal.line; c.fillRect(0, gy, W, Math.max(2, this.u * 0.6));
    c.globalAlpha = 0.35;
    // Zemin çizgileri öne geldikçe hızlanır.
    for (let i = 0; i < 46; i++) { const f = hsh(i, 8), span = W * 1.15, x = ((((hsh(i, 7) * span - run * (1 + f * 0.7)) % span) + span) % span) - W * 0.08; c.fillRect(Math.round(x), Math.round(gy + 10 + f * (H - gy - 14)), 8 + hsh(i, 9) * 16, 2); }
    c.globalAlpha = 1;
    litter(c, W, gy, H - gy, this.u, run, pal);
  }
  /** Her şeyin önündeki hava: yağmur ve yaprak. */
  front() {
    const { ctx: c, W, H, gy, pal, now: w, time: t } = this;
    rain(c, W, H, this.still ? 1 : t, w.rain, mix(pal.fg, pal.fog, 0.4));
    if (!pal.day && !this.still) splashes(c, W, gy, H, t, w.rain, this.u, pal.line);
    leaves(c, W, gy, t, w.leaf, pal.leaf, W * (pal.day ? 0.1 : 0.16), pal.day ? 3 : Math.max(3, this.u));
  }

  /** Bir kare ilerletir ve çizer. dt = saniye. */
  render(dt: number) {
    const { ctx: c, pal, dino } = this;
    this.measure();
    if (!this.W) return;
    this.backdrop(dt, this.base + dino.x * this.W * 0.12);
    const { W, gy, u, time: t } = this;

    for (const f of this.flags) {
      const x = Math.round(f.x * W), wave = this.still ? 0 : Math.round(Math.sin(t * 4 + x) * u * 0.4);
      c.fillStyle = f.on ? pal.fg : pal.line; c.fillRect(x, gy - 19 * u, u, 19 * u);
      c.fillStyle = f.on ? pal.ember : pal.day ? "#ffffff" : mix(pal.line, pal.bg, 0.35);
      c.fillRect(x + u, gy - 19 * u, 4 * u, 5 * u); c.fillRect(x + 5 * u, gy - 19 * u + wave, 3 * u, 5 * u);
    }

    // Dar ekranda dinozorun kuyruğu kenardan taşmasın.
    const edge = (10 * u) / W, target = Math.max(dino.target, edge);
    if (dino.x < edge) dino.x = edge;
    const left = target - dino.x, walking = !this.still && Math.abs(left) > 0.002;
    if (this.still) dino.x = target;
    else if (walking) {
      dino.dir = Math.sign(left);
      const go = Math.min(Math.abs(left), (W < 700 ? 0.3 : 0.24) * (1 + Math.abs(left) * 2.2) * dt);
      dino.x += go * dino.dir; dino.step += (go * W) / (18 * u);
    }
    const tree = treeSet(pal, this.grove)[0]!;
    let lift = 0;
    for (const x of this.trees) {
      sprite(c, tree, x * W - (tree[0]!.length * u) / 2, gy, u, pal.tree, pal.ink);
      const near = (dino.x - x) / Math.max(0.034, (14 * u) / W);
      if (Math.abs(near) < 1) lift = Math.max(lift, Math.cos((near * Math.PI) / 2) * 18 * u);
    }
    if (dino.hop > 0) { dino.hop = this.still ? 0 : Math.max(0, dino.hop - dt / 0.55); lift = Math.max(lift, Math.sin(dino.hop * Math.PI) * 16 * u); }
    if (!this.hideDino) {
      c.save(); c.translate(Math.round(dino.x * W), 0); if (dino.dir < 0) c.scale(-1, 1);
      c.fillStyle = pal.day ? "rgba(20,41,74,.28)" : "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(0, gy + 2, 9 * u, 1.3 * u, 0, 0, 7); c.fill();
      drawDino(c, { cx: 0, feetY: gy - lift + 1, u, step: lift ? 0.5 : walking ? dino.step : 0, pal, bob: lift ? 0 : 0.5 });
      c.restore();
    }
    this.front();
  }
}
