import { ExternalLink, Gamepad2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GAME_STATUS } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, dateTimeLong, paged } from "@/components/panel/ui";
import LongText from "@/components/ui/LongText";
import Modal from "@/components/ui/Modal";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getEffectiveDeadline } from "@/modules/jam/service";
import { listFeedbackForTeamGame } from "@/modules/judging/service";
import { buildGamePreviewUrl, getTeamSubmission, listGamesForEvent } from "@/modules/submissions/service";
import GamePreviewToggle from "@/modules/submissions/ui/GamePreviewToggle";
import { FinalizeVersionButton, GameInfoForm, ReviewDecisionForm, UploadHtml5ZipForm } from "@/modules/submissions/ui/SubmissionForms";
import { getMyActiveTeam } from "@/modules/teams/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oyun teslim — BAUNTEK Game Jam" };

export default async function EventGamesPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri ve eğitmen oyun teslim sayfasına giremez (404).
  const { actor } = await requireCan("submission.access", { eventId: event.id });
  const isManager = can(actor, "submission.manage", { eventId: event.id });

  const [myTeam, deadline, allGames] = await Promise.all([
    getMyActiveTeam(actor, event.id),
    getEffectiveDeadline(event.id),
    isManager ? listGamesForEvent(actor, event.id) : Promise.resolve([]),
  ]);
  const mine = myTeam ? await getTeamSubmission(actor, event.id, myTeam.team.id) : null;
  const juryFeedback = mine?.game ? await listFeedbackForTeamGame(actor, event.id, mine.game.id) : [];

  const { rows, pager } = paged(allGames, sp, `/panel/etkinlik/${slug}/oyun`);
  return (
    <>
      <PageHeader
        title={isManager ? "Oyunlar" : "Oyunumuz"}
        description={[isManager ? "Kesinleşen oyunları test et ve yayına al." : null, deadline.effectiveDeadline ? `Son teslim: ${formatDateTR(deadline.effectiveDeadline, dateTimeLong)}` : null].filter(Boolean).join(" ")}
        badge={mine?.game && <Badge tone={GAME_STATUS[mine.game.status]?.tone}>{GAME_STATUS[mine.game.status]?.label ?? mine.game.status}</Badge>}
        actions={mine?.game?.status === "published" && <Link href={`/oyun/${mine.game.slug}`} className="btn"><ExternalLink aria-hidden />Oyun sayfasını aç</Link>}
      />

      {myTeam && mine && (
        <>
          {mine.game?.reviewNote && <p className={`notice ${mine.game.status === "rejected" ? "notice-danger" : ""}`}><span><strong className="font-medium">Organizatör notu:</strong> {mine.game.reviewNote}</span></p>}
          <Card title="1. Oyun bilgileri" description={`${myTeam.team.name} takımı`}><GameInfoForm eventId={event.id} teamId={myTeam.team.id} eventSlug={event.slug} initial={mine.game} /></Card>
          {mine.game && (
            <Card title="2. HTML5 sürümü" description="Sürümü yükle, tarayıcıda dene, sonra jüri için kesinleştir."><UploadHtml5ZipForm eventSlug={event.slug} /></Card>
          )}
          {mine.game && mine.versions.length > 0 && (
            <Card title="Yüklenen sürümler" flush>
              <ul className="divide-y divide-line">
                {mine.versions.map((v) => (
                  <li key={v.id} className="space-y-3 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-medium">Sürüm {v.versionNo}</div>
                        <div className="hint">{v.fileCount} dosya, {Math.max(1, Math.round(v.totalBytes / 1024))} KB{v.notes ? ` · ${v.notes}` : ""}</div>
                      </div>
                      <FinalizeVersionButton eventId={event.id} teamId={myTeam.team.id} versionId={v.id} isFinal={mine.game!.finalVersionId === v.id} />
                    </div>
                    {v.buildStatus === "ready" && (
                      <GamePreviewToggle title={`${mine.game!.title} v${v.versionNo}`} previewUrl={buildGamePreviewUrl(v.id, v.entryPath)} label={`v${v.versionNo} sürümünü test et`} />
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {juryFeedback.length > 0 && (
            <Card title="Jüri geri bildirimleri" flush>
              <ul className="divide-y divide-line">
                {juryFeedback.map((fb, idx) => <li key={idx} className="py-4"><p className="hint">Jüri {idx + 1}</p><LongText className="mt-0.5">{fb.feedback}</LongText></li>)}
              </ul>
            </Card>
          )}
        </>
      )}

      {!isManager && !myTeam && <Card><Empty title="Henüz bir takımda değilsin" icon={<Gamepad2 aria-hidden />}>Oyun teslimi için bir takımın üyesi olman gerekir.</Empty></Card>}

      {isManager && (
        <Card flush>
          {allGames.length === 0 ? <Empty title="Henüz oyun yok" icon={<Gamepad2 aria-hidden />}>Takımlar oyunlarını kaydettikçe burada listelenir.</Empty> : (
            <ul className="divide-y divide-line">
              {rows.map(({ game, teamName }) => (
                <li key={game.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-80">
                      <div className="flex flex-wrap items-center gap-2"><h2 className="font-medium">{game.title}</h2><Badge tone={GAME_STATUS[game.status]?.tone}>{GAME_STATUS[game.status]?.label ?? game.status}</Badge></div>
                      <p className="hint">{[teamName, game.engine].filter(Boolean).join(" · ")}</p>
                      <LongText className="mt-2 text-muted">{game.description}</LongText>
                      {!game.finalVersionId && <p className="mt-2 hint">Takım henüz sürüm kesinleştirmedi.</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {game.githubUrl && <a href={game.githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink aria-hidden />GitHub</a>}
                      {game.status === "published" && <Link href={`/oyun/${game.slug}`} className="btn btn-ghost btn-sm"><ExternalLink aria-hidden />Oyun sayfası</Link>}
                      {game.finalVersionId && game.status !== "rejected" && (
                        <Modal size="sm" className="btn btn-sm" trigger="Reddet" triggerLabel={`${game.title}: reddet`} title="Yayını reddet" description={game.title}><ReviewDecisionForm eventId={event.id} gameId={game.id} decision="rejected" /></Modal>
                      )}
                      {game.finalVersionId && game.status !== "published" && (
                        <Modal size="sm" className="btn btn-primary btn-sm" trigger="Yayınla" triggerLabel={`${game.title}: yayınla`} title="Oyunu yayınla" description={game.title}><ReviewDecisionForm eventId={event.id} gameId={game.id} decision="published" /></Modal>
                      )}
                    </div>
                  </div>
                  {game.finalVersionId && <GamePreviewToggle title={game.title} previewUrl={buildGamePreviewUrl(game.finalVersionId, "index.html")} label="Oyunu test et" />}
                </li>
              ))}
            </ul>
          )}
          {pager}
        </Card>
      )}
    </>
  );
}
