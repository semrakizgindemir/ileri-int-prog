/**
 * Açılış sahnesi: perspektifte dev yandan dinozor yaklaşır, kükrer, "cam ekran" çatlar ve kırılır;
 * dinozor hero'daki oyuncu boyutuna iner (handoff). Saf çizim + zaman fonksiyonu; DOM yok.
 */
import { autumnTree, turbine } from "./autumn";
import { boat, grain, mill, town } from "./coast";
import { drawDino, drawFog, leaves, pineRidge, rain } from "./draw";
import type { ScenePal } from "./palette";
import { clouds, hill, sea } from "./summer";
import { clamp, hsh, lerp, mix, rng } from "./util";

type Ctx = CanvasRenderingContext2D;
export const T_ROAR = 3.0, T_CRACK = 3.3, T_BREAK = 3.8, HAND = 1.6, T_END = T_BREAK + 2.6, STEP_HZ = 2.3;

export type Pt = [number, number];
type Shard = { tri: [Pt, Pt, Pt]; mx: number; my: number; delay: number; vx: number; vy: number; rot: number };
type Edge = { ring: number; a: Pt; b: Pt };
export type GlassModel = { shards: Shard[]; edges: Edge[]; rings: number };

/** Sahne geometrisi: ekran boyutuna bağlı (yandan dino). */
export class Stage {
  snap: HTMLCanvasElement | null = null;
  private model: GlassModel | null = null;
  private key = "";
  constructor(public W: number, public H: number, public dpr: number, public pal: ScenePal) {}

  resize(W: number, H: number, dpr: number, pal: ScenePal) {
    if (W !== this.W || H !== this.H || dpr !== this.dpr || pal !== this.pal) { this.snap = null; this.model = null; }
    this.W = W; this.H = H; this.dpr = dpr; this.pal = pal;
  }
  zAt = (t: number) => { const p = clamp(t / T_ROAR); return 1 + 23 * Math.pow(1 - p, 1.25) - 0.12 * clamp((t - T_ROAR) / 0.5); };
  uMax = () => this.H * 0.031;
  hz = () => this.H * 0.52;
  feetAt = (z: number) => this.hz() + (this.H * 1.02 - this.hz()) / z;
  camX = (z: number) => this.W * (0.18 + 0.27 * Math.pow(clamp(1 - (z - 1) / 23), 0.8));
  impact = (): Pt => { const z = 0.88, u = this.uMax() / z, top = this.feetAt(z) - 23 * u; return [this.camX(z) + 6.5 * u, top + 5.5 * u]; };

  shake(t: number): Pt {
    let a = 0; const n = Math.floor(Math.min(t, T_ROAR) * STEP_HZ);
    for (let k = Math.max(1, n - 3); k <= n; k++) { const tk = k / STEP_HZ, u = this.uMax() / this.zAt(tk); a += Math.min(0.75 * u, 34) * Math.exp(-(t - tk) * 8); }
    if (t >= T_ROAR && t < T_BREAK) a += 8 + 16 * clamp((t - T_ROAR) / 0.5);
    return [a * Math.sin(t * 71), a * Math.cos(t * 57) * 0.8];
  }

  scene(c: Ctx, t: number, cracks: boolean) {
    const { W, H, pal } = this, h0 = this.hz(), [sx, sy] = this.shake(t);
    c.save(); c.translate(Math.round(sx), Math.round(sy));
    let g = c.createLinearGradient(0, 0, 0, h0); g.addColorStop(0, pal.sky[0]); g.addColorStop(0.55, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
    c.fillStyle = g; c.fillRect(-80, -80, W + 160, h0 + 80);
    const r = rng(11);
    if (!pal.day) for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * h0 * 0.7, tw = 0.5 + 0.5 * Math.sin(t * (1 + r() * 3) + i); c.fillStyle = `rgba(255,235,220,${(0.15 + 0.35 * tw) * (1 - pal.mist * 0.7)})`; c.fillRect(x, y, 3, 3); }
    const b = Math.max(6, Math.round(H / 72)), R = H * 0.17, scx = W / 2, scy = h0 - H * 0.12;
    for (let y = -R; y <= R; y += b) for (let x = -R; x <= R; x += b) {
      if (Math.hypot(x + b / 2, y + b / 2) > R) continue; const row = Math.floor((y + R) / b);
      if (!pal.day && y > 0 && row % 4 < Math.floor((y / R) * 3.2)) continue;
      c.fillStyle = mix(pal.sun2, pal.sun, clamp((y + R) / (2 * R))); c.fillRect(Math.round(scx + x), Math.round(scy + y), b + 0.5, b + 0.5);
    }
    const pz = Math.max(10, Math.round(W / 70));
    if (pal.day) {
      const q = pal.day, px = Math.max(5, Math.round(H / 90));
      clouds(c, W, h0, t, 0.7, px, "#ffffff", mix("#ffffff", pal.sky[1], 0.5));
      hill(c, W + 80, h0 - H * 0.04, H * 0.15, mix(q.far, pal.sky[1], 0.5), 21, px, W * 0.34, 0, 0.2);
      sea(c, W + 80, h0 - H * 0.045, H * 0.05, t, W / 2, px, q.sea, pal.sun2);
    } else pineRidge(c, W, h0, H * 0.1, mix(pal.sky[1], pal.fog, 0.5), 3, pz, 0);
    // Ufuk: gündüz kıyıdaki mahalle, değirmen ve tekneler; gece rüzgâr gülleri.
    const p = Math.max(2, grain(H) - 1), shore = () => h0;
    if (pal.day) {
      boat(c, W * 0.38, h0 - H * 0.02, p, "sail", 0, t, pal); boat(c, W * 0.64, h0 - H * 0.015, p, "fisher", 1, t, pal);
      town(c, W * 0.16, shore, p, 7, 101, pal); town(c, W * 0.86, shore, p, 6, 103, pal); mill(c, W * 0.73, h0, p, t * 0.6, pal);
    } else for (let i = 0; i < 5; i++) turbine(c, W * (0.08 + 0.2 * i + 0.05 * hsh(i, 4)), h0 - H * 0.015, H * (0.2 - 0.02 * (i % 3)), t * 0.8 + i * 1.7, mix("#c3d1e6", pal.fog, 0.35));
    c.globalAlpha = 0.55; drawFog(c, W, h0 - H * 0.14, H * 0.2, pal, pal.mist, 8, 1, t * 14); c.globalAlpha = 1;
    if (pal.day) hill(c, W + 80, h0 + 2, H * 0.05, pal.day.hill, 33, Math.max(5, Math.round(H / 90)), W * 0.3, 0, 0.3);
    else pineRidge(c, W, h0 + 2, H * 0.06, mix(pal.ground, pal.fog, 0.3), 5, Math.round(pz * 0.8), 0);
    if (!pal.day) for (let i = 0; i < 16; i++) autumnTree(c, W * ((i + 0.2 + 0.6 * hsh(i, 15)) / 16), h0 + H * 0.012, p, Math.floor(hsh(i, 16) * 42), 0.35, pal.ground);
    g = c.createLinearGradient(0, h0, 0, H); g.addColorStop(0, pal.day?.wheat ?? mix(pal.ground, pal.fog, 0.5)); g.addColorStop(0.35, pal.ground); g.addColorStop(1, pal.day ? mix(pal.ground, "#b9742a", 0.3) : mix(pal.ground, "#000000", 0.5));
    c.fillStyle = g; c.fillRect(-80, h0, W + 160, H - h0 + 80);
    c.strokeStyle = pal.grid; c.lineWidth = 2;
    for (let i = -12; i <= 12; i++) { c.globalAlpha = 0.16; c.beginPath(); c.moveTo(W / 2 + i * W * 0.045, h0); c.lineTo(W / 2 + i * W * 0.24, H + 40); c.stroke(); }
    for (let k = 1; k <= 16; k++) { const d = Math.pow(k / 16, 2.3), y = h0 + (H - h0) * d; c.globalAlpha = 0.08 + 0.2 * d; c.beginPath(); c.moveTo(-40, y); c.lineTo(W + 40, y); c.stroke(); }
    c.globalAlpha = 1;
    g = c.createLinearGradient(0, h0 - H * 0.1, 0, h0 + H * 0.08); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.55, mix(pal.fog, pal.sky[2], 0.4)); g.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = pal.day ? 0 : 0.55; c.fillStyle = g; c.fillRect(-80, h0 - H * 0.1, W + 160, H * 0.18); c.globalAlpha = 1;

    for (let k = 1; k <= Math.floor(T_ROAR * STEP_HZ); k++) { // adım tozu
      const tk = k / STEP_HZ, age = t - tk; if (age < 0 || age > 0.9) continue;
      const zk = this.zAt(tk), uk = this.uMax() / zk, fy = this.feetAt(zk), fx0 = this.camX(zk) + (k % 2 ? -3.5 : 3.5) * uk, rr = rng(k * 97);
      for (let j = 0; j < 8; j++) { const a = rr() * Math.PI, sp = (2 + rr() * 6) * uk; c.globalAlpha = (1 - age / 0.9) * 0.5; c.fillStyle = mix(pal.fog, pal.fg, 0.3); const s = uk * (0.7 + age * 1.8); c.fillRect(fx0 + Math.cos(a) * sp * age * 2 - s / 2, fy - Math.sin(a) * sp * age * 1.2 - s / 2, s, s); }
    }
    c.globalAlpha = 1;
    const z = this.zAt(t), u = this.uMax() / z, feetY = this.feetAt(z), cx = this.camX(z);
    const roaring = t >= T_ROAR, step = roaring ? Math.round(T_ROAR * STEP_HZ) : t * STEP_HZ;
    c.fillStyle = "rgba(0,0,0,0.45)"; c.beginPath(); c.ellipse(cx, Math.min(feetY, H + 60), 9 * u, 1.4 * u, 0, 0, 7); c.fill();
    drawDino(c, { cx, feetY, u, step, open: roaring ? clamp((t - T_ROAR) / 0.15) : 0, pal, fog: clamp((z - 1) / 14, 0, 0.85), bob: roaring ? 0 : 1 });
    c.globalAlpha = 0.22 * pal.mist; drawFog(c, W, h0 + H * 0.02, H * 0.22, pal, pal.mist, 10, 3, t * 30); c.globalAlpha = 1;
    rain(c, W, H, t, pal.rain, mix(pal.fg, pal.fog, 0.4)); leaves(c, W, H, t, pal.leaves, pal.leaf, W * 0.12);
    if (t >= T_ROAR) {
      const tr = t - T_ROAR, [ix, iy] = this.impact();
      if (tr < 1) { c.strokeStyle = pal.ember; c.globalAlpha = 1 - tr; c.lineWidth = 10; c.beginPath(); c.arc(ix, iy, tr * W * 0.9, 0, 7); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(ix, iy, tr * W * 0.75, 0, 7); c.stroke(); c.globalAlpha = 1; }
      c.fillStyle = `rgba(255,240,220,${0.5 * Math.exp(-tr * 7)})`; c.fillRect(-80, -80, W + 160, H + 160);
    }
    g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, pal.day ? "rgba(20,41,74,0.18)" : "rgba(0,0,0,0.6)"); c.fillStyle = g; c.fillRect(-80, -80, W + 160, H + 160);
    c.restore();
    if (cracks && t >= T_CRACK) this.drawCracks(c, clamp((t - T_CRACK) / (T_BREAK - T_CRACK)), sx, sy);
  }

  /** Çatlak ağı: halkalar + sektörler, rastgelelik tohumludur. */
  glass(): GlassModel {
    const key = `${this.W}x${this.H}`; if (this.model && this.key === key) return this.model; this.key = key;
    const { W, H } = this, r = rng(7), SEC = 14, rings = [0, 0.07, 0.16, 0.28, 0.44, 0.66, 0.95, 1.4], R0 = Math.hypot(W, H) / 2, [cx, cy] = this.impact();
    const pts: Pt[][] = rings.map((rr, i) => Array.from({ length: SEC }, (_, j): Pt => {
      const a = ((j + (i ? (r() - 0.5) * 0.6 : 0)) / SEC) * Math.PI * 2, rad = i ? rr * R0 * (1 + (r() - 0.5) * 0.25) : 0;
      return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
    }));
    const P = (i: number, j: number) => pts[i]![j]!;
    const shards: Shard[] = [], edges: Edge[] = [];
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < SEC; j++) {
      const j2 = (j + 1) % SEC, tris: [Pt, Pt, Pt][] = [[P(i, j), P(i + 1, j), P(i + 1, j2)]];
      if (i > 0) tris.push([P(i, j), P(i + 1, j2), P(i, j2)]);
      for (const tri of tris) {
        const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, d = Math.hypot(mx - cx, my - cy) || 1;
        shards.push({ tri, mx, my, delay: i * 0.07 + r() * 0.06, vx: ((mx - cx) / d) * (40 + r() * 170), vy: -r() * H * 0.22, rot: (r() - 0.5) * 5 });
      }
      edges.push({ ring: i, a: P(i, j), b: P(i + 1, j) });
      if (i > 0) edges.push({ ring: i - 0.5, a: P(i, j), b: P(i, j2) });
    }
    this.model = { shards, edges, rings: rings.length - 1 };
    return this.model;
  }

  drawCracks(c: Ctx, p: number, sx: number, sy: number) {
    const m = this.glass(); c.save(); c.translate(sx, sy); c.lineCap = "round";
    for (const pass of [0, 1]) {
      c.strokeStyle = pass ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.5)"; c.lineWidth = pass ? 1.6 : 4;
      for (const e of m.edges) { if (e.ring > p * m.rings) continue; c.beginPath(); c.moveTo(e.a[0], e.a[1]); c.lineTo(e.b[0], e.b[1]); c.stroke(); }
    }
    c.restore();
  }

  ensureSnap() {
    if (this.snap) return;
    const s = document.createElement("canvas"); s.width = this.W * this.dpr; s.height = this.H * this.dpr;
    const sc = s.getContext("2d")!; sc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.scene(sc, T_BREAK - 0.001, true);
    this.snap = s;
  }

  /** Kırılma: parçalar yerçekimiyle düşer, kırılma anında beyaz flaş. */
  shatter(c: Ctx, t: number) {
    this.ensureSnap(); const { W, H } = this, tt = t - T_BREAK, G = H * 2.4, m = this.glass();
    for (const sh of m.shards) {
      const s = tt - sh.delay; let dx = 0, dy = 0, rot = 0, al = 1;
      if (s > 0) { dx = sh.vx * s; dy = sh.vy * s + 0.5 * G * s * s; rot = sh.rot * s; al = clamp(1 - (s - 1.5) / 0.6); }
      if (al <= 0 || sh.my + dy > H + 300) continue;
      c.save(); c.translate(sh.mx + dx, sh.my + dy); c.rotate(rot); c.translate(-sh.mx, -sh.my); c.globalAlpha = al;
      c.beginPath(); c.moveTo(...sh.tri[0]); c.lineTo(...sh.tri[1]); c.lineTo(...sh.tri[2]); c.closePath(); c.clip();
      c.drawImage(this.snap!, 0, 0, W, H); c.restore();
      c.save(); c.translate(sh.mx + dx, sh.my + dy); c.rotate(rot); c.translate(-sh.mx, -sh.my); c.globalAlpha = al * 0.55; c.strokeStyle = "#fff"; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(...sh.tri[0]); c.lineTo(...sh.tri[1]); c.lineTo(...sh.tri[2]); c.closePath(); c.stroke(); c.restore();
    }
    if (tt < 0.3) { c.fillStyle = `rgba(255,245,230,${0.6 * (1 - tt / 0.3)})`; c.fillRect(0, 0, W, H); }
  }

  /** Dev dinozor kırılmadan sonra derinliğe koşup oyuncu boyutuna iner. player = hero'daki oyuncunun ekran konumu. */
  handoff(c: Ctx, t: number, player: { cx: number; feetY: number; u: number }) {
    const s = clamp((t - T_BREAK) / HAND), e = s * s * (3 - 2 * s), z0 = this.zAt(T_BREAK), u0 = this.uMax() / z0, fy0 = this.feetAt(z0), cx0 = this.camX(z0);
    const u = u0 * Math.pow(player.u / u0, e), cx = lerp(cx0, player.cx, e), fy = lerp(fy0, player.feetY, e), step = Math.round(T_ROAR * STEP_HZ) + (t - T_BREAK) * 5;
    c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.ellipse(cx, Math.min(fy, this.H + 60), 9 * u, 1.4 * u, 0, 0, 7); c.fill();
    drawDino(c, { cx, feetY: fy, u, step, open: s < 0.3 ? 1 : 0, pal: this.pal, fog: 0, bob: e });
  }

  /** t anındaki tam kare (fx canvas'ına). */
  render(c: Ctx, t: number, player: { cx: number; feetY: number; u: number }) {
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H);
    if (t >= T_END) return;
    if (t < T_BREAK) this.scene(c, t, true);
    else { this.shatter(c, t); if (t < T_BREAK + HAND) this.handoff(c, t, player); }
  }
}
