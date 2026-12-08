import { describe, expect, it } from "vitest";
import { formBalancedTeams, type ParticipantInput } from "./algorithm";

describe("takım oluşturma algoritması (kabul 10)", () => {
  it("kabul 10: yetersiz tasarımcıyla tutarsız takım üretilmez; yeterli olunca dengeli ve yeniden üretilebilir kurulur", () => {
    const members: ParticipantInput[] = [
      ...Array.from({ length: 12 }, (_, i) => ({ userId: `p-${i}`, category: "programmer" as const })),
      ...Array.from({ length: 2 }, (_, i) => ({ userId: `d-${i}`, category: "designer" as const })),
    ];

    // size=4, N=14 → T=3 ama D=2 < 3*1 → hata!
    const bad = formBalancedTeams({ members, size: 4, minDesigners: 1, minProgrammers: 1, seed: 42 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain("Yetersiz tasarımcı");

    // size=5, N=14 → T=2, D=2 >= 2*1 → 2 dengeli takım
    const good1 = formBalancedTeams({ members, size: 5, minDesigners: 1, minProgrammers: 1, seed: 42 });
    const good2 = formBalancedTeams({ members, size: 5, minDesigners: 1, minProgrammers: 1, seed: 42 });
    expect(good1).toEqual(good2); // aynı tohum = aynı sonuç
    expect(good1.ok).toBe(true);
    if (good1.ok) {
      expect(good1.teams).toHaveLength(2);
      expect(good1.teams.every((t) => t.designers >= 1 && t.programmers >= 1)).toBe(true);
    }
  });

  it("500 rastgele senaryoda özellik testleri: boyut farkı ≤ 1, her üye tek takımda, minD/minP sağlanır", () => {
    for (let s = 1; s <= 500; s++) {
      const pCount = 2 + (s % 25);
      const dCount = 1 + ((s * 7) % 12);
      const size = 2 + (s % 6);
      const minD = s % 3;
      const minP = 1;
      const members: ParticipantInput[] = [
        ...Array.from({ length: pCount }, (_, i) => ({ userId: `p-${s}-${i}`, category: "programmer" as const })),
        ...Array.from({ length: dCount }, (_, i) => ({ userId: `d-${s}-${i}`, category: "designer" as const })),
      ];
      const res = formBalancedTeams({ members, size, minDesigners: minD, minProgrammers: minP, seed: s * 997 });
      const T = Math.max(1, Math.floor(members.length / size));
      if (dCount < T * minD || pCount < T * minP) {
        expect(res.ok).toBe(false);
        continue;
      }
      expect(res.ok).toBe(true);
      if (res.ok) {
        const sizes = res.teams.map((t) => t.members.length);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        const seen = new Set<string>();
        for (const t of res.teams) {
          expect(t.designers).toBeGreaterThanOrEqual(minD);
          expect(t.programmers).toBeGreaterThanOrEqual(minP);
          for (const m of t.members) {
            expect(seen.has(m.userId)).toBe(false);
            seen.add(m.userId);
          }
        }
        expect(seen.size).toBe(members.length);
      }
    }
  });
});
