import { describe, expect, it } from "vitest";
import { RunnerGame } from "./runner";
import { TREES } from "./draw";

function make(hi = 0) {
  const g = new RunnerGame(hi);
  g.trees = TREES.pine; g.layout(1200, 700); g.reset(7); g.hold = false;
  return g;
}

describe("RunnerGame", () => {
  it("aynı tohum aynı engel dizisini üretir", () => {
    const a = make(), b = make();
    a.setMode("demo"); b.setMode("demo");
    a.advance(5); b.advance(5);
    expect(a.obs.map((o) => [o.x, o.n])).toEqual(b.obs.map((o) => [o.x, o.n]));
  });

  it("demo modu 60 saniyede hiç çarpmaz (kendi kendine zıplar)", () => {
    const g = make(); g.setMode("demo");
    let hit = false;
    for (let i = 0; i < 60 * 60; i++) { g.update(1 / 60); if (g.hits()) hit = true; }
    expect(hit).toBe(false);
    expect(g.mode).toBe("demo");
  });

  it("oyunda hiç zıplamayan oyuncu ağaca çarpıp GAME OVER olur ve HI kaydedilir", () => {
    const events: [number, boolean][] = [];
    const g = new RunnerGame(0, { onDie: (s, hi) => events.push([s, hi]) });
    g.trees = TREES.pine; g.layout(1200, 700); g.reset(3); g.hold = false; g.setMode("play");
    for (let i = 0; i < 60 * 30 && g.mode === "play"; i++) g.update(1 / 60);
    expect(g.mode).toBe("over");
    expect(events).toHaveLength(1);
    expect(g.hi).toBe(Math.floor(g.score));
  });

  it("GAME OVER'dan 350 ms sonra basınca yeniden başlar; öncesinde başlamaz", () => {
    const g = make(); g.setMode("play"); g.deadAt = 1000; g.mode = "over";
    expect(g.press(1200, 5)).toBe(false);
    expect(g.mode).toBe("over");
    expect(g.press(1400, 5)).toBe(true);
    expect(g.mode).toBe("play");
    expect(g.dist).toBe(0);
  });

  it("gösterimden devralınca dünya sıfırlanmaz, puan sıfırdan başlar; ilk anda çarpma sayılmaz", () => {
    const g = make(); g.setMode("demo"); g.advance(12);
    const at = g.dist, obs = g.obs.length;
    expect(g.press(0, 1)).toBe(true);
    expect([g.mode, g.dist, g.obs.length]).toEqual(["play", at, obs]);
    g.y = 0; g.obs = [{ ...g.obs[0]!, x: g.dist + g.px }]; g.update(1 / 60);
    expect(g.mode).toBe("play");
    expect(g.score).toBeLessThan(1);
  });

  it("hangi anda devralınırsa alınsın oyuncunun ilk engele tepki süresi olur", () => {
    for (let t = 2; t < 14; t += 0.37) {
      const g = make(); g.setMode("demo"); g.advance(t); g.press(0, 1);
      const at = g.time;
      for (let i = 0; i < 60 * 30 && g.mode === "play"; i++) g.update(1 / 60);
      expect(g.mode).toBe("over"); // yardım sonsuza dek sürmez
      expect(g.time - at).toBeGreaterThan(2);
    }
  });

  it("görünüm değişince yoldaki bütün engeller yerinde yeni türe döner", () => {
    const g = make(); g.setMode("demo"); g.advance(8);
    const centres = g.obs.map((o) => o.x + o.w / 2);
    expect(centres.length).toBeGreaterThan(1);
    for (const kind of ["flower", "maple", "pine"] as const) {
      g.setTrees(TREES[kind]);
      for (const o of g.obs) { expect(o.spr).toBe(TREES[kind][o.tall ? 1 : 0]); expect(o.h).toBe(o.spr.length * g.u); }
      g.obs.forEach((o, i) => expect(o.x + o.w / 2).toBeCloseTo(centres[i]!));
    }
    let hit = false;
    for (let i = 0; i < 60 * 40; i++) { if (i % 97 === 0) g.setTrees(TREES[i % 2 ? "flower" : "maple"]); g.update(1 / 60); if (g.hits()) hit = true; }
    expect(hit).toBe(false);
  });

  it("oyundan çıkınca gösterim sürer ve kendi kendine çarpmaz", () => {
    const g = make(); g.setMode("play");
    for (let i = 0; i < 60 * 30 && g.mode === "play"; i++) g.update(1 / 60);
    expect(g.mode).toBe("over");
    g.resume();
    let hit = false;
    for (let i = 0; i < 60 * 20; i++) { g.update(1 / 60); if (g.hits()) hit = true; }
    expect([g.mode, hit]).toEqual(["demo", false]);
  });

  it("zıplama yerdeyken çalışır, havada ikinci zıplama olmaz", () => {
    const g = make(); g.setMode("play");
    expect(g.jump()).toBe(true);
    expect(g.jump()).toBe(false);
    g.advance(2);
    expect(g.ground).toBe(true);
  });

  it("hold/paused iken tuş etkisizdir", () => {
    const g = make(); g.setMode("demo");
    g.hold = true; expect(g.press(0, 1)).toBe(false);
    g.hold = false; g.paused = true; expect(g.press(0, 1)).toBe(false);
    expect(g.mode).toBe("demo");
  });

  it("skor mesafeyle artar ve hız tavanı VMAX'ı aşmaz", () => {
    const g = make(); g.setMode("play");
    g.reset(2); g.obs = []; g.spawnAt = 1e9;
    g.advance(20);
    expect(g.v).toBeLessThanOrEqual(g.k().VMAX + 1e-6);
    expect(g.score).toBeGreaterThan(0);
  });
});
