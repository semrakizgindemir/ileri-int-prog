export type CriterionDef = { id: string; weight: number; maxScore: number };

/** Kriter puanlarını ağırlıklı 0–100 ölçeğine dönüştürür. Tüm aktif kriterler doldurulmalıdır. */
export function computeWeightedEvaluation(
  criteria: readonly CriterionDef[],
  scores: Record<string, number>,
): { ok: true; total: number; normalized: Record<string, number> } | { ok: false; error: string } {
  if (criteria.length === 0) return { ok: false, error: "Bu etkinlik için henüz değerlendirme kriteri tanımlanmamış." };
  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);
  if (totalWeight <= 0) return { ok: false, error: "Kriter ağırlıkları toplamı sıfırdan büyük olmalı." };

  let weightedSum = 0;
  const normalized: Record<string, number> = {};
  for (const c of criteria) {
    const raw = scores[c.id];
    if (raw === undefined || Number.isNaN(raw)) return { ok: false, error: "Tüm kriterler için puan girin." };
    if (raw < 0 || raw > c.maxScore) return { ok: false, error: `Puan 0 ile ${c.maxScore} arasında olmalı.` };
    normalized[c.id] = raw;
    weightedSum += (raw / c.maxScore) * 100 * c.weight;
  }
  const total = Math.round((weightedSum / totalWeight) * 100) / 100;
  return { ok: true, total, normalized };
}

export { csvCell } from "@/lib/csv";

export type ScoreBreakdown = {
  evaluatorAvg: number | null;
  githubScore: number | null;
  gradeBonus: number;
  prevRejectedBonus: number;
  extendedPenalty: number;
  finalScore: number;
};

/**
 * Adayın toplam sıralama puanını hesaplar:
 * - Organizatör bağımsız puanlarının ortalaması
 * - Ayarlanan GitHub ağırlığı > 0 ve GitHub puanı mevcutsa ağırlıklı karışım (eksikse cezalandırmaz)
 * - 2.–3. sınıf bonusu + önceki etkinlikte ret almış aday bonusu (PDF 04, kabul 03)
 * - Uzatmalı öğrenci (grade >= 5) kuralı penalty ise kesinti uygulanır
 */
export function computeFinalScore(input: {
  evaluatorTotals: readonly number[];
  githubScore: number | null;
  githubWeight: number;
  grade: number;
  grade23Bonus: number;
  hasPreviousRejection: boolean;
  prevRejectedBonus: number;
  extendedRule?: "exclude" | "penalty" | "flag";
  extendedPenalty?: number;
}): ScoreBreakdown {
  const evaluatorAvg =
    input.evaluatorTotals.length > 0
      ? Math.round((input.evaluatorTotals.reduce((a, b) => a + b, 0) / input.evaluatorTotals.length) * 100) / 100
      : null;

  let base = evaluatorAvg ?? 0;
  if (input.githubWeight > 0 && input.githubScore !== null) {
    const gw = Math.min(100, Math.max(0, input.githubWeight));
    base = evaluatorAvg !== null ? (evaluatorAvg * (100 - gw) + input.githubScore * gw) / 100 : input.githubScore;
  }

  const gradeBonus = input.grade === 2 || input.grade === 3 ? input.grade23Bonus : 0;
  const prevRejectedBonus = input.hasPreviousRejection ? input.prevRejectedBonus : 0;
  const extendedPenalty = input.grade >= 5 && input.extendedRule === "penalty" ? (input.extendedPenalty ?? 0) : 0;
  const finalScore = Math.round(Math.min(100, Math.max(0, base + gradeBonus + prevRejectedBonus - extendedPenalty)) * 100) / 100;

  return { evaluatorAvg, githubScore: input.githubScore, gradeBonus, prevRejectedBonus, extendedPenalty, finalScore };
}
