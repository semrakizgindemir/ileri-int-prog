import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getEffectiveDeadline } from "@/modules/jam/service";
import { listFeedbackForTeamGame } from "@/modules/judging/service";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { buildGamePreviewUrl, getTeamSubmission, listGamesForEvent } from "@/modules/submissions/service";
import GamePreviewToggle from "@/modules/submissions/ui/GamePreviewToggle";
import { FinalizeVersionButton, GameInfoForm, ReviewPublishForm, UploadHtml5ZipForm } from "@/modules/submissions/ui/SubmissionForms";
import { getMyActiveTeam } from "@/modules/teams/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oyun teslim — BAUNTEK Game Jam" };

const GAME_STATUS: Record<string, string> = {
  draft: "Taslak",
  submitted: "Teslim edildi (yayın onayı bekliyor)",
  published: "Yayında",
  rejected: "Reddedildi",
};

export default async function EventGamesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri ve eğitmen oyun teslim sayfasına giremez (404).
  const { user, actor } = await requireCan("submission.access", { eventId: event.id });
  const isManager = can(actor, "submission.manage", { eventId: event.id });

  const [myTeam, deadline, allGames, unreadCount] = await Promise.all([
    getMyActiveTeam(actor, event.id),
    getEffectiveDeadline(event.id),
    isManager ? listGamesForEvent(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);
  const mine = myTeam ? await getTeamSubmission(actor, event.id, myTeam.team.id) : null;
  const juryFeedback = mine?.game ? await listFeedbackForTeamGame(actor, event.id, mine.game.id) : [];

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="oyun" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-pixel text-3xl font-bold">{isManager ? "Oyun teslimleri ve yayın onayı" : "Oyun teslimim"}</h1>
        {deadline.effectiveDeadline && (
          <span className="font-mono text-xs text-muted">
            Son teslim: {formatDateTR(deadline.effectiveDeadline, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>

      {/* KATILIMCI: TAKIM OYUNU BİLGİ + HTML5 ZIP YÜKLEME + SÜRÜM ÖNİZLEME & KESİNLEŞTİRME */}
      {myTeam && mine && (
        <>
          <section className="px-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">Takım oyunu — {myTeam.team.name}</h2>
              {mine.game && (
                <span className="border-2 border-[var(--border)] bg-surface-2 px-2 py-0.5 font-mono text-xs font-bold">
                  {GAME_STATUS[mine.game.status] ?? mine.game.status}
                </span>
              )}
            </div>
            {mine.game?.status === "published" && (
              <p className="text-sm">
                <Link href={`/oyun/${mine.game.slug}`} className="font-bold underline underline-offset-4">
                  Kalıcı oyun sayfasını aç ve tarayıcıda oyna ↗
                </Link>
              </p>
            )}
            {mine.game?.reviewNote && (
              <p className="border-l-4 border-accent pl-3 text-sm">Organizatör notu: <strong>{mine.game.reviewNote}</strong></p>
            )}
            <GameInfoForm eventId={event.id} teamId={myTeam.team.id} initial={mine.game} />
          </section>

          {mine.game && (
            <section className="px-card p-6 space-y-4">
              <h2 className="text-xl font-bold">HTML5 oyun paketleri ({mine.versions.length} sürüm)</h2>
              <UploadHtml5ZipForm eventSlug={event.slug} />

              {mine.versions.length > 0 && (
                <ul className="space-y-3 border-t border-[var(--border)] pt-3 text-sm">
                  {mine.versions.map((v) => (
                    <li key={v.id} className="space-y-2 border-b border-[var(--border)] pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong>v{v.versionNo}</strong> ({v.fileCount} dosya · {Math.max(1, Math.round(v.totalBytes / 1024))} KB)
                          {v.notes && <span className="ml-2 text-muted">— {v.notes}</span>}
                        </div>
                        <FinalizeVersionButton
                          eventId={event.id}
                          teamId={myTeam.team.id}
                          versionId={v.id}
                          isFinal={mine.game!.finalVersionId === v.id}
                        />
                      </div>
                      {v.buildStatus === "ready" && (
                        <GamePreviewToggle
                          title={`${mine.game!.title} v${v.versionNo}`}
                          previewUrl={buildGamePreviewUrl(v.id, v.entryPath)}
                          label={`v${v.versionNo} sürümünü test et ▶`}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* SONUÇLAR AÇIKLANDIĞINDA TAKIMA JÜRİ GERİ BİLDİRİMLERİ */}
          {juryFeedback.length > 0 && (
            <section className="px-card p-6 space-y-3 text-sm">
              <h2 className="text-xl font-bold">Jüri geri bildirimleri ({juryFeedback.length})</h2>
              <ul className="space-y-2">
                {juryFeedback.map((fb, idx) => (
                  <li key={idx} className="border border-[var(--border)] bg-surface-2 p-3">
                    <div className="font-mono text-xs text-muted">Jüri #{idx + 1}</div>
                    <p className="mt-1 whitespace-pre-line">{fb.feedback}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {!isManager && !myTeam && (
        <p className="px-card p-6 text-sm text-muted">Oyun teslimi yapabilmek için aktif bir takım üyesi olmalısın.</p>
      )}

      {/* ORGANİZATÖR: YAYIN ÖNCESİ TEST + YAYIN ONAYI / REDDİ */}
      {isManager && (
        <section className="px-card p-6 text-sm space-y-4">
          <h2 className="text-xl font-bold">Tüm oyunlar ({allGames.length})</h2>
          {allGames.length === 0 ? (
            <p className="text-muted">Henüz kaydedilmiş oyun yok.</p>
          ) : (
            <ul className="space-y-4">
              {allGames.map(({ game, teamName }) => (
                <li key={game.id} className="border-2 border-[var(--border)] p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <strong className="text-base">{game.title}</strong>{" "}
                      <span className="text-muted">({teamName})</span>
                      {game.engine && <span className="ml-2 font-mono text-xs text-muted">· {game.engine}</span>}
                    </div>
                    <span className="font-mono text-xs font-bold">{GAME_STATUS[game.status] ?? game.status}</span>
                  </div>
                  <p className="text-muted">{game.description}</p>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {game.status === "published" && (
                      <Link href={`/oyun/${game.slug}`} className="font-bold underline underline-offset-4">Kalıcı oyun sayfası ↗</Link>
                    )}
                    {game.githubUrl && (
                      <a href={game.githubUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">GitHub ↗</a>
                    )}
                    {!game.finalVersionId && <span className="text-muted">Kesinleştirilmiş HTML5 sürümü henüz yok.</span>}
                  </div>
                  {game.finalVersionId && (
                    <>
                      <GamePreviewToggle
                        title={game.title}
                        previewUrl={buildGamePreviewUrl(game.finalVersionId, "index.html")}
                        label="Yayın öncesi oyunu test et ▶"
                      />
                      <ReviewPublishForm eventId={event.id} gameId={game.id} status={game.status} />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </EventShell>
  );
}
