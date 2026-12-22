/**
 * Etkinliğin süreçte nerede olduğu — landing'deki altı durağın aynısı. Yalnızca tarihlerden ve durumdan
 * hesaplanır (hiçbir tarih sabit değildir). Panel parkurunda dinozorun durduğu yer budur.
 */
export const PHASES = ["Başvuru", "Seçim", "Eğitim Kampı", "Game Jam", "Jüri", "Arşiv"] as const;
export type PhaseIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type ProgressInput = {
  status: "draft" | "published" | "archived";
  applicationDeadline: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  stages: ReadonlyArray<{ kind: string; startsAt: Date | null; endsAt: Date | null }>;
  resultsAnnounced: boolean;
};

export function eventProgress(e: ProgressInput, now: Date): { phase: PhaseIndex; next: { label: string; at: Date } | null } {
  const stage = (kind: string) => e.stages.find((s) => s.kind === kind);
  const training = stage("training")?.startsAt ?? null;
  const jam = stage("competition")?.startsAt ?? e.startsAt;
  const jamEnd = stage("competition")?.endsAt ?? e.endsAt;
  const passed = (d: Date | null) => !!d && now >= d;

  const phase: PhaseIndex =
    e.status === "archived" || e.resultsAnnounced ? 5
    : passed(jamEnd) ? 4
    : passed(jam) ? 3
    : passed(training) ? 2
    : passed(e.applicationDeadline) ? 1
    : 0;

  const upcoming = (label: string, at: Date | null) => (at && at > now ? { label, at } : null);
  const next =
    phase === 0 ? upcoming("Son başvuruya", e.applicationDeadline)
    : phase === 1 ? upcoming("Eğitim kampına", training) ?? upcoming("Game Jam'e", jam)
    : phase === 2 ? upcoming("Game Jam'e", jam)
    : phase === 3 ? upcoming("Jam bitimine", jamEnd)
    : null;
  return { phase, next: e.status === "draft" ? null : next };
}
