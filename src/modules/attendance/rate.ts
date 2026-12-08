/**
 * Devam oranı hesabı (saf fonksiyon, docs/PLAN/04-faz4 §4.2):
 * rate = (present + late) / (totalRequiredSessions - excused)
 * Mazeretli oturumlar paydadan düşer; payda <= 0 ise null ("henüz hesaplanamaz").
 */
export function computeAttendanceRate(input: {
  totalSessions: number;
  statuses: readonly string[];
}): { attended: number; excused: number; effectiveTotal: number; rate: number | null } {
  const attended = input.statuses.filter((s) => s === "present" || s === "late").length;
  const excused = input.statuses.filter((s) => s === "excused").length;
  const effectiveTotal = Math.max(0, input.totalSessions - excused);
  if (effectiveTotal === 0) return { attended, excused, effectiveTotal, rate: null };
  return { attended, excused, effectiveTotal, rate: Math.round((attended / effectiveTotal) * 100) };
}
