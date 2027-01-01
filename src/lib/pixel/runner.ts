/**
 * Hero koşu oyunu — Chrome-dino tarzı, DOM'suz saf motor (birim testli).
 * Çizim render.ts'te; burada yalnızca fizik, engel üretimi, çarpışma ve skor var.
 * Birim: u = piksel boyu (ekrana göre 3–6 px). Tüm hızlar u ile ölçeklenir.
 */
import { clamp, rng } from "./util";

export type Mode = "off" | "idle" | "demo" | "play" | "over";
export type Obstacle = { x: number; w: number; sw: number; n: number; tall: boolean; spr: readonly string[]; h: number };
export type Dust = { x: number; y: number; vx: number; vy: number; life: number; max: number; s: number };
export type RunnerEvents = {
  onJump?: () => void; onLand?: () => void; onDie?: (score: number, isHi: boolean) => void; onMilestone?: (score: number) => void;
};

export class RunnerGame {
  mode: Mode = "off";
  hold = true; paused = false; down = false;
  W = 0; H = 0; u = 5; gy = 0; px = 0;
  dist = 0; v = 0; y = 0; vy = 0; ground = true; step = 0; time = 0;
  obs: Obstacle[] = []; dust: Dust[] = []; spawnAt = 0;
  /** start: oyuncunun devraldığı yer, puan buradan sayılır. safe: bu ana kadar dino yardımla koşar, çarpma sayılmaz. */
  private start = 0; private safe = 0;
  score = 0; hi: number; lastMs = 0; deadAt = 0;
  private r: () => number;
  /** [alçak, yüksek] ağaç sprite'ları (palete göre değişir). */
  trees: readonly (readonly string[])[] = [["#"], ["#"]];

  constructor(hi = 0, public ev: RunnerEvents = {}) {
    this.hi = hi;
    this.r = rng(1);
  }

  k() {
    const u = this.u;
    return { g: 555 * u, v0: 194 * u, V0: 62 * u, VMAX: 150 * u, VDEMO: 82 * u, ACC: 1.6 * u };
  }

  /** gy (zemin) ve u verilirse sahneninkiler kullanılır. */
  layout(W: number, H: number, gy = H * 0.84, u?: number) {
    this.W = Math.round(W); this.H = Math.round(H);
    this.u = u ?? clamp(Math.round(this.H / 170), 3, this.W < 700 ? 4 : 6);
    this.gy = gy;
    this.px = Math.round(this.W * (this.W < 700 ? 0.2 : 0.16));
  }

  reset(seed: number) {
    this.r = rng(seed || 1);
    this.dist = 0; this.v = this.k().V0; this.y = 0; this.vy = 0; this.ground = true; this.step = 0;
    this.obs = []; this.dust = []; this.score = 0; this.lastMs = 0; this.spawnAt = this.W * 1.1; this.start = 0; this.safe = 0;
  }

  setMode(m: Mode) { this.mode = m; }

  jump(): boolean {
    if (!this.ground) return false;
    this.vy = this.k().v0; this.ground = false; this.ev.onJump?.();
    return true;
  }

  /** Alçak engeller en çok kaç tane yan yana durur: geniş olanlar aşılabilsin diye daha az. */
  private lowMax() { return this.trees[0]![0]!.length > 6 ? 2 : 3; }
  private shape(tall: boolean, n: number): Omit<Obstacle, "x"> {
    const spr = this.trees[tall ? 1 : 0]!, sw = spr[0]!.length * this.u;
    return { n, tall, spr, sw, w: n * sw + (n - 1) * this.u, h: spr.length * this.u };
  }
  /** Görünüm değişti: yoldaki engeller de yerlerinde yeni türe döner (ayçiçeği ↔ ağaç). */
  setTrees(trees: RunnerGame["trees"]) {
    this.trees = trees;
    this.obs = this.obs.map((o) => { const s = this.shape(o.tall, o.tall ? o.n : Math.min(o.n, this.lowMax())); return { x: o.x + (o.w - s.w) / 2, ...s }; });
  }

  private spawn() {
    const u = this.u, r = this.r, tall = r() < 0.45;
    const o = this.shape(tall, tall ? 1 + (r() < 0.35 ? 1 : 0) : 1 + Math.floor(r() * this.lowMax()));
    this.obs.push({ x: this.spawnAt, ...o });
    this.spawnAt += o.w + this.v * 0.8 + (24 + r() * 70) * u;
  }

  /** Oyuncunun çarpışma kutusu engel kutusuyla kesişiyor mu? */
  hits(): boolean {
    const u = this.u, L = this.px - 3 * u, R = this.px + 7 * u;
    for (const o of this.obs) {
      const ol = o.x - this.dist + 0.5 * u, or = o.x - this.dist + o.w - 0.5 * u;
      if (R > ol && L < or && this.y < o.h - 0.5 * u) return true;
    }
    return false;
  }

  update(dt: number) {
    if (this.mode !== "demo" && this.mode !== "play") return;
    const k = this.k(), u = this.u, play = this.mode === "play";
    this.time += dt;
    this.v = Math.min(play ? k.VMAX : k.VDEMO, this.v + k.ACC * dt);
    this.dist += this.v * dt;
    while (this.spawnAt < this.dist + this.W + 140 * u) this.spawn();
    this.obs = this.obs.filter((o) => o.x + o.w > this.dist - 60);
    if (!this.ground) {
      this.vy -= k.g * dt * (this.down ? 2.3 : 1); this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.ground = true; this.ev.onLand?.();
        for (let i = 0; i < 6; i++) this.dust.push({ x: this.px - 3 * u + i * u * 0.8, y: this.gy, vx: -(10 + this.r() * 40) * u * 0.2, vy: -(6 + this.r() * 14) * u * 0.2, life: 0.35 + this.r() * 0.2, max: 0.5, s: u * (0.6 + this.r() * 0.6) });
      }
    } else {
      this.step += dt * (3 + this.v / u / 18);
      if (this.r() < dt * 14) this.dust.push({ x: this.px - 4 * u, y: this.gy, vx: -this.v * 0.12, vy: -(4 + this.r() * 8) * u * 0.2, life: 0.3, max: 0.3, s: u * 0.7 });
    }
    // Gösterimde ve devralmadan sonraki ilk anda dinozor kendi kendine kaçar.
    const nx = this.obs.find((o) => o.x - this.dist + o.w > this.px - 8 * u), ahead = nx ? nx.x - this.dist - this.px : Infinity;
    const help = play && this.safe > 0;
    if ((!play || help) && nx && this.ground) {
      const ocx = ahead + nx.w / 2;
      if (ocx < this.v * 0.34 && ocx > -nx.w) this.jump();
    }
    if (play) {
      // Yardım, önü açılınca biter: oyuncunun ilk engele en az 0,8 saniyesi olur.
      if (help) { if (this.time > this.safe && this.ground && ahead > this.v * 0.8) this.safe = 0; }
      else if (this.hits()) this.die();
      this.score = (this.dist - this.start) / u / 6;
      const ms = Math.floor(this.score / 100);
      if (ms > this.lastMs && ms > 0) { this.lastMs = ms; this.ev.onMilestone?.(this.score); }
    }
    for (const p of this.dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.dust = this.dust.filter((p) => p.life > 0);
  }

  die() {
    this.mode = "over"; this.deadAt = performance.now();
    const s = Math.floor(this.score), isHi = s > this.hi;
    if (isHi) this.hi = s;
    this.ev.onDie?.(s, isHi);
  }

  /** Oyundan gösterime döner: dünya kaldığı yerden sürer, dinozorun üstündeki engel kalkar. */
  resume() { this.obs = this.obs.filter((o) => o.x - this.dist > this.px + 40 * this.u); this.down = false; this.safe = 0; this.mode = "demo"; }

  /** Dokunma/boşluk: demo'dan oyuna kesintisiz geçer (dünya sıfırlanmaz), oyunda zıplar, bitince yeniden başlatır. now = ms. */
  press(now: number, seed: number): boolean {
    if (this.hold || this.paused) return false;
    if (this.mode === "demo") { this.start = this.dist; this.safe = this.time + 1.5; this.score = 0; this.lastMs = 0; this.mode = "play"; this.jump(); return true; }
    if (this.mode === "idle") { this.reset(seed); this.mode = "play"; this.jump(); return true; }
    if (this.mode === "play") return this.jump();
    if (this.mode === "over" && now - this.deadAt > 350) { this.reset(seed); this.mode = "play"; return true; }
    return false;
  }

  /** Sabit adımlı ilerletme (testler ve intro sonrası eşitleme için). */
  advance(sec: number) { for (let s = sec; s > 0; s -= 1 / 60) this.update(1 / 60); }
}
