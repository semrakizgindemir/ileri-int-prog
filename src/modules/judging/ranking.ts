/**
 * Jüri sonuç hesaplama ve eşitlik bozma (tie-break) saf fonksiyonu (docs/PLAN/06-faz6 §6.3).
 */
export type CriterionSpec = { id: string; key: string; weight: number; minScore: number; maxScore: number };

export type GameJudgingInput = {
  gameId: string;
  title: string;
  teamName: string;
  finalizedAtMs: number;
  publicVotes: number;
  /** Yalnızca ONAYLI değerlendirmelerin kriter puanları */
  approvedEvaluations: Array<{ scores: Record<string, number> }>;
};

export type RankedGame = {
  gameId: string;
  title: string;
  teamName: string;
  evaluationCount: number;
  weightedScore: number;
  medianScore: number;
  publicVotes: number;
  criterionAverages: Record<string, number>;
  rank: number;
};

function median(xs: readonly number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function computeJuryRanking(criteria: readonly CriterionSpec[], games: readonly GameJudgingInput[]): RankedGame[] {
  const computed = games.map((g) => {
    const evalTotals: number[] = [];
    const critSums = new Map<string, number>();

    for (const ev of g.approvedEvaluations) {
      let evTotal = 0;
      for (const c of criteria) {
        const raw = ev.scores[c.id] ?? c.minScore;
        const norm = (raw - c.minScore) / (c.maxScore - c.minScore);
        evTotal += norm * c.weight;
        critSums.set(c.key, (critSums.get(c.key) ?? 0) + norm * 100);
      }
      evalTotals.push(evTotal);
    }

    const n = g.approvedEvaluations.length;
    const weightedScore = n > 0 ? evalTotals.reduce((a, b) => a + b, 0) / n : 0;
    const medianScore = median(evalTotals);
    const criterionAverages: Record<string, number> = {};
    for (const c of criteria) {
      criterionAverages[c.key] = n > 0 ? Math.round(((critSums.get(c.key) ?? 0) / n) * 100) / 100 : 0;
    }

    return {
      gameId: g.gameId,
      title: g.title,
      teamName: g.teamName,
      evaluationCount: n,
      weightedScore: Math.round(weightedScore * 100) / 100,
      medianScore: Math.round(medianScore * 100) / 100,
      publicVotes: g.publicVotes,
      criterionAverages,
      finalizedAtMs: g.finalizedAtMs,
      _rawScore: weightedScore,
      _rawMedian: medianScore,
    };
  });

  // Eşitlik bozma sırası: ağırlıklı skor ↓ → medyan ↓ → halk oyu ↓ → daha erken kesinleştirme ↑ → gameId ↑
  computed.sort((a, b) => {
    if (Math.abs(b._rawScore - a._rawScore) > 1e-9) return b._rawScore - a._rawScore;
    if (Math.abs(b._rawMedian - a._rawMedian) > 1e-9) return b._rawMedian - a._rawMedian;
    if (b.publicVotes !== a.publicVotes) return b.publicVotes - a.publicVotes;
    if (a.finalizedAtMs !== b.finalizedAtMs) return a.finalizedAtMs - b.finalizedAtMs;
    return a.gameId < b.gameId ? -1 : 1;
  });

  return computed.map((c, idx) => ({
    gameId: c.gameId,
    title: c.title,
    teamName: c.teamName,
    evaluationCount: c.evaluationCount,
    weightedScore: c.weightedScore,
    medianScore: c.medianScore,
    publicVotes: c.publicVotes,
    criterionAverages: c.criterionAverages,
    rank: idx + 1,
  }));
}
