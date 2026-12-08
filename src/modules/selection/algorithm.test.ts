import { describe, expect, it } from "vitest";
import { allocateSeats, compareFairCandidates, placeFairCandidates, type ClassBucket, type FairCandidate } from "./algorithm";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("sınıf-adil seçim algoritması (02-dilim-3.3 §5)", () => {
  it("plan worked example: Q=10, [18,6,4,2] → α=0.5:[4,2,2,2], α=1:[6,2,1,1], α=0:s4=2 & toplam=10", () => {
    const counts = new Map<ClassBucket, number>([[1, 18], [2, 6], [3, 4], [4, 2]]);
    const best = new Map<ClassBucket, number>([[1, 95], [2, 92], [3, 88], [4, 80]]);

    const half = allocateSeats(counts, 10, 0.5, best);
    expect([half.get(1), half.get(2), half.get(3), half.get(4)]).toEqual([4, 2, 2, 2]);

    const prop = allocateSeats(counts, 10, 1, best);
    expect([prop.get(1), prop.get(2), prop.get(3), prop.get(4)]).toEqual([6, 2, 1, 1]);

    const equal = allocateSeats(counts, 10, 0, best);
    expect(equal.get(4)).toBe(2);
    expect((equal.get(1) ?? 0) + (equal.get(2) ?? 0) + (equal.get(3) ?? 0) + (equal.get(4) ?? 0)).toBe(10);
    // Artık eşitliğinde en yüksek best score'lu sınıf 1 ve 2 alır
    expect([equal.get(1), equal.get(2), equal.get(3), equal.get(4)]).toEqual([3, 3, 2, 2]);
  });

  it("uç durumlar: Q=0, N=0, Q>N, tek kova, eşit puan tie-break", () => {
    expect(placeFairCandidates([], { quota: 10, waitlistSize: 5, alpha: 0.5 }).asil).toHaveLength(0);
    const one: FairCandidate = { id: "a", bucket: 2, total: 80, gpa: 3.5, createdAtMs: 100 };
    expect(placeFairCandidates([one], { quota: 0, waitlistSize: 1, alpha: 0.5 }).asil).toHaveLength(0);
    expect(placeFairCandidates([one], { quota: 5, waitlistSize: 2, alpha: 0.5 }).asil).toHaveLength(1);

    // Tek kova = saf puan sırası (P8)
    const sameBucket: FairCandidate[] = [
      { id: "c1", bucket: 2, total: 70, gpa: 3.0, createdAtMs: 10 },
      { id: "c2", bucket: 2, total: 90, gpa: 3.0, createdAtMs: 20 },
      { id: "c3", bucket: 2, total: 90, gpa: 3.5, createdAtMs: 30 },
    ];
    const r = placeFairCandidates(sameBucket, { quota: 2, waitlistSize: 1, alpha: 0.5 });
    expect(r.asil.map((x) => x.id)).toEqual(["c3", "c2"]);
    expect(r.yedek.map((x) => x.id)).toEqual(["c1"]);
  });

  it("8 özellik testi (P1–P8) sabit tohumlu 500 rastgele senaryoda sağlanır", () => {
    const rng = mulberry32(20261208);
    const buckets: ClassBucket[] = [1, 2, 3, 4, 5];

    for (let run = 0; run < 500; run++) {
      const n = Math.floor(rng() * 60);
      const Q = Math.floor(rng() * 35);
      const Y = Math.floor(rng() * 20);
      const alpha = [0, 0.25, 0.5, 0.75, 1][Math.floor(rng() * 5)]!;

      const candidates: FairCandidate[] = [];
      for (let i = 0; i < n; i++) {
        candidates.push({
          id: `id-${String(i).padStart(3, "0")}`,
          bucket: buckets[Math.floor(rng() * buckets.length)]!,
          total: Math.round(rng() * 10000) / 100,
          gpa: Math.round(rng() * 400) / 100,
          createdAtMs: Math.floor(rng() * 1_000_000),
        });
      }

      const res = placeFairCandidates(candidates, { quota: Q, waitlistSize: Y, alpha });

      // P1: Σ s = min(Q, N)
      expect(res.asil.length).toBe(Math.min(Q, n));
      // P7: Y büyüklüğüne uyulur
      expect(res.yedek.length).toBe(Math.min(Y, Math.max(0, n - res.asil.length)));
      // P6: Asil, yedek, seçilmedi ayrık ve toplamı N
      const allIds = new Set([...res.asil.map((x) => x.id), ...res.yedek.map((x) => x.id), ...res.secilmedi.map((x) => x.id)]);
      expect(allIds.size).toBe(n);

      // P2 & P3: Kova içi tam olarak en yüksek s_g aday seçili (düşük puanlı öne geçemez)
      for (const b of buckets) {
        const inB = candidates.filter((c) => c.bucket === b).sort(compareFairCandidates);
        const s = res.seatAllocation.get(b) ?? 0;
        expect(s).toBeLessThanOrEqual(inB.length);
        const expectedTop = new Set(inB.slice(0, s).map((c) => c.id));
        const actualInB = res.asil.filter((c) => c.bucket === b).map((c) => c.id);
        expect(actualInB.length).toBe(s);
        for (const id of actualInB) expect(expectedTop.has(id)).toBe(true);
      }

      // P5: Girdi sırası karıştırılınca çıktı aynı (deterministik)
      if (run < 50 && n > 1) {
        const shuffled = [...candidates].reverse();
        const res2 = placeFairCandidates(shuffled, { quota: Q, waitlistSize: Y, alpha });
        expect(res2.asil.map((x) => x.id)).toEqual(res.asil.map((x) => x.id));
        expect(res2.yedek.map((x) => x.id)).toEqual(res.yedek.map((x) => x.id));
      }
    }
  });
});
