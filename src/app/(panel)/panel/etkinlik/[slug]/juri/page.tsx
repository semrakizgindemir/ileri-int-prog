import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { toLocalInput } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { getEventResults, getJudgingSetup, listMyJuryAssignmentsDetailed } from "@/modules/judging/service";
import {
  AssignJurorForm,
  AwardsManagerForms,
  CriteriaBuilderForm,
  JurorEvaluationCard,
  RemoveJurorAssignmentButton,
  VotingAndResultsForm,
} from "@/modules/judging/ui/JudgingForms";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { buildGamePreviewUrl } from "@/modules/submissions/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Jüri değerlendirmesi — BAUNTEK Game Jam" };

export default async function EventJuryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("event.panel.access", { eventId: event.id });
  const isManager = can(actor, "judging.manage", { eventId: event.id });
  const isJuror = can(actor, "judging.score", { eventId: event.id });
  if (!isManager && !isJuror) notFound();

  const [jurorData, setup, results, members, unreadCount] = await Promise.all([
    isJuror ? listMyJuryAssignmentsDetailed(actor, event.id) : Promise.resolve(null),
    isManager ? getJudgingSetup(actor, event.id) : Promise.resolve(null),
    isManager ? getEventResults(actor, event.id) : Promise.resolve(null),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);

  const jurors = members.filter((m) => m.role === "jury").map((m) => ({ userId: m.userId, fullName: m.fullName }));
  const finalizedGames = (setup?.finalizedGames ?? []).map((x) => ({ id: x.game.id, title: x.game.title, teamName: x.teamName }));

  const evalByPair = new Map(
    (setup?.evaluations ?? []).map((e) => [`${e.gameId}:${e.jurorId}`, e]),
  );
  const progressCounts = (setup?.assignments ?? []).reduce(
    (acc, a) => {
      const ev = evalByPair.get(`${a.assignment.gameId}:${a.assignment.jurorId}`);
      if (ev?.status === "approved") acc.approved += 1;
      else if (ev) acc.draft += 1;
      else acc.pending += 1;
      return acc;
    },
    { approved: 0, draft: 0, pending: 0 },
  );

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="juri" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-pixel text-3xl font-bold">{isManager ? "Jüri, ödüller ve sonuçlar" : "Jüri değerlendirme masası"}</h1>
        {results?.announced && (
          <Link href={`/etkinlik/${event.slug}/sonuclar`} className="px-btn bg-surface px-3 py-1.5 text-xs">
            Herkese açık sonuç sayfası ↗
          </Link>
        )}
      </div>

      {/* JÜRİ DEĞERLENDİRME MASASI */}
      {isJuror && jurorData && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Bana atanan oyunlar ({jurorData.assignments.length})</h2>
          {jurorData.assignments.length === 0 ? (
            <p className="px-card p-6 text-sm text-muted">Sana henüz bir oyun atanmamış. Organizatör atama yaptığında oyunlar burada listelenecek.</p>
          ) : (
            jurorData.assignments.map((a) => (
              <JurorEvaluationCard
                key={a.assignment.id}
                eventId={event.id}
                game={a.game}
                teamName={a.teamName}
                criteria={jurorData.criteria}
                evaluation={a.evaluation}
                previewUrl={a.game.finalVersionId ? buildGamePreviewUrl(a.game.finalVersionId, a.entryPath ?? "index.html") : null}
              />
            ))
          )}
        </section>
      )}

      {/* ORGANİZATÖR: KRİTERLER, ATAMA & İLERLEME MATRİSİ, ÖDÜLLER, SONUÇ YAYINI */}
      {isManager && setup && results && (
        <>
          <section className="px-card p-6 space-y-3">
            <h2 className="text-xl font-bold">1. Değerlendirme kriterleri (ağırlık toplamı = 100)</h2>
            <CriteriaBuilderForm
              eventId={event.id}
              initial={setup.criteria.map((c) => ({ key: c.key, label: c.label, weight: c.weight, minScore: c.minScore, maxScore: c.maxScore }))}
              locked={setup.criteriaSet?.status === "locked"}
            />
          </section>

          <section className="px-card p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">2. Jüri atamaları ve ilerleme matrisi ({setup.assignments.length})</h2>
              <span className="font-mono text-xs text-muted">
                Onaylı: <strong>{progressCounts.approved}</strong> · Taslak: <strong>{progressCounts.draft}</strong> · Bekleyen: <strong>{progressCounts.pending}</strong>
              </span>
            </div>
            <AssignJurorForm eventId={event.id} jurors={jurors} games={finalizedGames} />
            {setup.assignments.length > 0 && (
              <div className="overflow-x-auto border-t border-[var(--border)] pt-3">
                <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-[var(--border)] text-xs">
                      <th className="py-1.5 pr-3">Jüri</th>
                      <th className="py-1.5 pr-3">Oyun (Takım)</th>
                      <th className="py-1.5 pr-3">Durum</th>
                      <th className="py-1.5 pr-3">Geri bildirim</th>
                      <th className="py-1.5">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {setup.assignments.map((a) => {
                      const ev = evalByPair.get(`${a.assignment.gameId}:${a.assignment.jurorId}`);
                      const isApproved = ev?.status === "approved";
                      return (
                        <tr key={a.assignment.id} className="border-b border-[var(--border)] align-top">
                          <td className="py-2 pr-3">
                            <strong>{a.jurorName}</strong>
                            <div className="font-mono text-xs text-muted">{a.jurorEmail}</div>
                          </td>
                          <td className="py-2 pr-3">
                            <strong>{a.gameTitle}</strong> <span className="text-xs text-muted">({a.teamName})</span>
                          </td>
                          <td className="py-2 pr-3 whitespace-nowrap">
                            <span className="border border-[var(--border)] bg-surface-2 px-2 py-0.5 font-mono text-xs font-bold">
                              {isApproved ? "Onaylı ✓" : ev ? "Taslak" : "Bekliyor"}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-xs text-muted max-w-xs">
                            {ev?.feedback ? (ev.feedback.length > 120 ? `${ev.feedback.slice(0, 120)}…` : ev.feedback) : "—"}
                          </td>
                          <td className="py-2 whitespace-nowrap">
                            {isApproved ? (
                              <span className="font-mono text-xs text-muted">Kilitli</span>
                            ) : (
                              <RemoveJurorAssignmentButton eventId={event.id} assignmentId={a.assignment.id} />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table></div>
              </div>
            )}
          </section>

          <section className="px-card p-6 space-y-4">
            <h2 className="text-xl font-bold">3. Ödüller ve kazananlar ({setup.awards.length})</h2>
            <AwardsManagerForms eventId={event.id} awards={setup.awards} games={finalizedGames} />
            {setup.awards.length > 0 && (
              <ul className="space-y-1 border-t border-[var(--border)] pt-3 text-sm">
                {setup.awards.map((aw) => (
                  <li key={aw.id}>
                    <strong>{aw.name}</strong> ({aw.kind}): {aw.winners.map((w) => w.gameTitle).join(", ") || "Kazanan henüz atanmadı"}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="px-card p-6 space-y-4">
            <h2 className="text-xl font-bold">4. Sonuç yayını ve halk oylaması</h2>
            <VotingAndResultsForm
              eventId={event.id}
              announced={results.announced}
              defaultAnnounceAt={toLocalInput(setup.criteriaSet?.announceAt ?? null)}
              defaultVotingOpensAt={toLocalInput(setup.criteriaSet?.votingOpensAt ?? null)}
              defaultVotingClosesAt={toLocalInput(setup.criteriaSet?.votingClosesAt ?? null)}
            />
          </section>

          <section className="px-card p-6 text-sm space-y-3">
            <h2 className="text-xl font-bold">Canlı sıralama ({results.announced ? "Yayınlandı ✓" : "Taslak — halka gizli"})</h2>
            {results.ranking.length === 0 ? (
              <p className="text-muted">Henüz kesinleştirilmiş oyun yok.</p>
            ) : (
              <div className="relative overflow-x-auto"><table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-[var(--border)]">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Oyun</th>
                    <th className="py-2 pr-3">Ağırlıklı Skor</th>
                    <th className="py-2">Halk oyu</th>
                  </tr>
                </thead>
                <tbody>
                  {results.ranking.map((r) => (
                    <tr key={r.gameId} className="border-b border-[var(--border)]">
                      <td className="py-2 pr-3 font-mono font-bold">{r.rank}</td>
                      <td className="py-2 pr-3"><strong>{r.title}</strong> ({r.teamName})</td>
                      <td className="py-2 pr-3 font-mono">{r.weightedScore.toFixed(2)} ({r.evaluationCount} onaylı jüri)</td>
                      <td className="py-2 font-mono">{r.publicVotes}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </section>
        </>
      )}
    </EventShell>
  );
}
