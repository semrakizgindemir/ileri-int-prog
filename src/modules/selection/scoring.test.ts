import { describe, expect, it } from "vitest";
import { computeFinalScore, computeWeightedEvaluation, csvCell } from "./scoring";

describe("selection scoring", () => {
  it("ağırlıklı kriter puanını 0–100 ölçeğinde hesaplar", () => {
    const res = computeWeightedEvaluation(
      [
        { id: "c1", weight: 60, maxScore: 10 },
        { id: "c2", weight: 40, maxScore: 100 },
      ],
      { c1: 8, c2: 50 },
    );
    expect(res).toEqual({ ok: true, total: 68, normalized: { c1: 8, c2: 50 } });
  });

  it("eksik veya aralık dışı puanı reddeder", () => {
    expect(computeWeightedEvaluation([{ id: "c1", weight: 50, maxScore: 10 }], {}).ok).toBe(false);
    expect(computeWeightedEvaluation([{ id: "c1", weight: 50, maxScore: 10 }], { c1: 11 }).ok).toBe(false);
  });

  it("2–3. sınıf ve önceki ret bonusları ile GitHub ağırlığını doğru birleştirir", () => {
    const res = computeFinalScore({
      evaluatorTotals: [60, 80], // avg 70
      githubScore: 90,
      githubWeight: 20, // 70*0.8 + 90*0.2 = 74
      grade: 3,
      grade23Bonus: 5,
      hasPreviousRejection: true,
      prevRejectedBonus: 10,
    });
    expect(res).toEqual({ evaluatorAvg: 70, githubScore: 90, gradeBonus: 5, prevRejectedBonus: 10, extendedPenalty: 0, finalScore: 89 });
  });

  it("CSV hücrelerinde formül enjeksiyonunu engeller", () => {
    expect(csvCell("=CMD|' /C calc'!A0")).toBe("\"'=CMD|' /C calc'!A0\"");
    expect(csvCell("+1+1")).toBe("\"'+1+1\"");
    expect(csvCell("-2")).toBe("\"'-2\"");
    expect(csvCell("@SUM(A1)")).toBe("\"'@SUM(A1)\"");
    expect(csvCell('Ali "Veli"')).toBe('"Ali ""Veli"""');
  });
});
