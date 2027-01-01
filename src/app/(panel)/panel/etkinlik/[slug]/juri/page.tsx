import { ExternalLink, Plus, Scale, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, Stat, Table, Tabs, pickTab, paged } from "@/components/panel/ui";
import LongText from "@/components/ui/LongText";
import Modal from "@/components/ui/Modal";
import { toLocalInput } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can, hasRole } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { AWARD_KIND } from "@/modules/judging/labels";
import { getEventResults, getJudgingSetup, listMyJuryAssignmentsDetailed } from "@/modules/judging/service";
import {
  AssignJurorForm,
  AssignWinnerForm,
  CreateAwardForm,
  CriteriaBuilderForm,
  JurorEvaluationCard,
  RemoveJurorAssignmentButton,
  VotingAndResultsForm,
} from "@/modules/judging/ui/JudgingForms";
import { buildGamePreviewUrl } from "@/modules/submissions/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Jüri değerlendirmesi — BAUNTEK Game Jam" };

export default async function EventJuryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const isManager = can(actor, "judging.manage", { eventId: event.id });
  const isJuror = can(actor, "judging.score", { eventId: event.id });
  if (!isManager && !isJuror) notFound();
  const ownScoring = isJuror && (!isManager || hasRole(actor, event.id, "jury"));

  const [jurorData, setup, results, members] = await Promise.all([
    ownScoring ? listMyJuryAssignmentsDetailed(actor, event.id) : Promise.resolve(null),
    isManager ? getJudgingSetup(actor, event.id) : Promise.resolve(null),
    isManager ? getEventResults(actor, event.id) : Promise.resolve(null),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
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

  const tab = pickTab(sp.sekme, ["atamalar", "siralama", "kriterler", "oduller", "yayin"]);
  const total = setup?.assignments.length ?? 0;
  const base = `/panel/etkinlik/${slug}/juri`, assignments = paged(setup?.assignments ?? [], sp, base), ranking = paged(results?.ranking ?? [], sp, base);

  return (
    <>
      <PageHeader
        title={isManager ? "Jüri ve sonuçlar" : "Değerlendirme"}
        description={isManager ? "Önce kriterleri belirle, sonra jüri ata, puanlar tamamlanınca sonuçları yayınla." : "Atanan oyunları oyna, puanla ve onayla. Onaylanan değerlendirme kilitlenir."}
        actions={results?.announced && <Link href={`/etkinlik/${event.slug}/sonuclar`} className="btn"><ExternalLink aria-hidden />Sonuç sayfası</Link>}
      />

      {jurorData && (jurorData.assignments.length === 0 ? (
        <Card><Empty title="Sana atanan oyun yok" icon={<Scale aria-hidden />}>Organizatör atama yaptığında oyunlar burada listelenir.</Empty></Card>
      ) : jurorData.assignments.map((a) => (
        <JurorEvaluationCard
          key={a.assignment.id}
          eventId={event.id}
          game={a.game}
          teamName={a.teamName}
          criteria={jurorData.criteria}
          evaluation={a.evaluation}
          previewUrl={a.game.finalVersionId ? buildGamePreviewUrl(a.game.finalVersionId, a.entryPath ?? "index.html") : null}
        />
      )))}

      {isManager && setup && results && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Onaylanan değerlendirme" value={<>{progressCounts.approved}<span className="text-muted">/{total}</span></>} />
            <Stat label="Taslak" value={progressCounts.draft} />
            <Stat label="Başlanmamış" value={progressCounts.pending} />
            <Stat label="Sonuçlar" value={results.announced ? "Yayında" : "Gizli"} />
          </div>
          <Tabs label="Jüri bölümleri" base={base} active={tab} items={[
            { key: "atamalar", label: "Atamalar", count: total }, { key: "siralama", label: "Sıralama" }, { key: "kriterler", label: "Kriterler", count: setup.criteria.length },
            { key: "oduller", label: "Ödüller", count: setup.awards.length }, { key: "yayin", label: "Sonuç yayını" },
          ]} />

          {tab === "atamalar" && (
            <Card title="Jüri atamaları ve ilerleme matrisi" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Jüri ata</>} title="Jüri ata"><AssignJurorForm eventId={event.id} jurors={jurors} games={finalizedGames} /></Modal>}>
              {total === 0 ? <Empty title="Henüz atama yok" icon={<Scale aria-hidden />}>Kesinleşen oyunlara jüri ata.</Empty> : (
                <Table caption="Jüri atamaları">
                  <thead><tr><th scope="col">Jüri</th><th scope="col">Oyun</th><th scope="col">Durum</th><th scope="col">Geri bildirim</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
                  <tbody>
                    {assignments.rows.map((a) => {
                      const ev = evalByPair.get(`${a.assignment.gameId}:${a.assignment.jurorId}`);
                      const isApproved = ev?.status === "approved";
                      return (
                        <tr key={a.assignment.id}>
                          <td><div className="font-medium">{a.jurorName}</div><div className="hint">{a.jurorEmail}</div></td>
                          <td><div>{a.gameTitle}</div><div className="hint">{a.teamName}</div></td>
                          <td><Badge tone={isApproved ? "ok" : ev ? "info" : "warn"}>{isApproved ? "Onaylı" : ev ? "Taslak" : "Bekliyor"}</Badge></td>
                          <td className="max-w-xs text-muted">{ev?.feedback ? <LongText>{ev.feedback}</LongText> : "—"}</td>
                          <td className="text-right">{isApproved ? <span className="hint">Kilitli</span> : <RemoveJurorAssignmentButton eventId={event.id} assignmentId={a.assignment.id} />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
              {assignments.pager}
            </Card>
          )}

          {tab === "siralama" && (
            <Card title="Sıralama" description={results.announced ? "Herkese açık sonuç sayfasında yayında." : "Yayınlanana kadar yalnızca organizatörler görür."} flush>
              {results.ranking.length === 0 ? <Empty title="Sıralanacak oyun yok" icon={<Trophy aria-hidden />}>Önce takımların oyun sürümünü kesinleştirmesi gerekir.</Empty> : (
                <Table caption="Oyun sıralaması">
                  <thead><tr><th scope="col">Sıra</th><th scope="col">Oyun</th><th scope="col" className="num">Ağırlıklı puan</th><th scope="col" className="num">Onaylı jüri</th><th scope="col" className="num">Halk oyu</th></tr></thead>
                  <tbody>
                    {ranking.rows.map((r) => (
                      <tr key={r.gameId}><td className="font-semibold">{r.evaluationCount > 0 ? r.rank : "—"}</td><td><div className="font-medium">{r.title}</div><div className="hint">{r.teamName}</div></td><td className="num font-medium">{r.evaluationCount > 0 ? r.weightedScore.toFixed(2) : "Puan yok"}</td><td className="num">{r.evaluationCount}</td><td className="num">{r.publicVotes}</td></tr>
                    ))}
                  </tbody>
                </Table>
              )}
              {ranking.pager}
            </Card>
          )}

          {tab === "kriterler" && (
            <Card title="Değerlendirme kriterleri" description="Ağırlıkların toplamı 100 olmalı.">
              <CriteriaBuilderForm
                eventId={event.id}
                initial={setup.criteria.map((c) => ({ key: c.key, label: c.label, weight: c.weight, minScore: c.minScore, maxScore: c.maxScore }))}
                locked={setup.criteriaSet?.status === "locked"}
              />
            </Card>
          )}

          {tab === "oduller" && (
            <Card title="Ödüller" flush actions={
              <>
                <Modal className="btn btn-sm" trigger="Kazanan belirle" title="Kazanan belirle"><AssignWinnerForm eventId={event.id} awards={setup.awards} games={finalizedGames} /></Modal>
                <Modal size="sm" className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Ödül</>} title="Yeni ödül"><CreateAwardForm eventId={event.id} /></Modal>
              </>
            }>
              {setup.awards.length === 0 ? <Empty title="Henüz ödül yok" icon={<Trophy aria-hidden />}>Önce ödülü ekle, kazananı sonra belirle.</Empty> : (
                <Table caption="Ödüller ve kazananlar">
                  <thead><tr><th scope="col">Ödül</th><th scope="col">Tür</th><th scope="col">Kazanan</th></tr></thead>
                  <tbody>
                    {setup.awards.map((aw) => (
                      <tr key={aw.id}><td className="font-medium">{aw.name}</td><td>{AWARD_KIND[aw.kind] ?? aw.kind}</td><td>{aw.winners.map((w) => w.gameTitle).join(", ") || <span className="text-muted">Belirlenmedi</span>}</td></tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          )}

          {tab === "yayin" && (
            <Card title="Sonuç yayını ve halk oylaması">
              <VotingAndResultsForm
                eventId={event.id}
                announced={results.announced}
                defaultAnnounceAt={toLocalInput(setup.criteriaSet?.announceAt ?? null)}
                defaultVotingOpensAt={toLocalInput(setup.criteriaSet?.votingOpensAt ?? null)}
                defaultVotingClosesAt={toLocalInput(setup.criteriaSet?.votingClosesAt ?? null)}
              />
            </Card>
          )}
        </>
      )}
    </>
  );
}
