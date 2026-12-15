import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR, toLocalInput } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import {
  getEffectiveDeadline,
  getTeamWorkspace,
  getVisibleTheme,
  listAllTeamProgress,
  listEventSupportRequests,
} from "@/modules/jam/service";
import {
  AddDevlogForm,
  AddTaskForm,
  AnswerSupportForm,
  CloseSupportButton,
  CreateSupportForm,
  DeleteTaskButton,
  ExtendDeadlineForm,
  SetDeadlineForm,
  SetGithubRepoForm,
  SetThemeForm,
  TaskStatusControl,
} from "@/modules/jam/ui/JamForms";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { getMyActiveTeam } from "@/modules/teams/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Game Jam — BAUNTEK Game Jam" };

const SUPPORT_STATUS: Record<string, string> = {
  open: "Açık",
  answered: "Yanıtlandı",
  closed: "Kapatıldı",
};

const GAME_STATUS: Record<string, string> = {
  draft: "Taslak",
  submitted: "Teslim edildi",
  published: "Yayında",
  rejected: "Reddedildi",
};

export default async function EventJamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; organizatör, eğitmen (destek) ve katılımcı erişir.
  const { user, actor } = await requireCan("jam.access", { eventId: event.id });
  const r = { eventId: event.id };
  const isManager = can(actor, "jam.manage", r);
  const canSupport = can(actor, "jam.support", r);
  const canTeam = can(actor, "team.access", r);

  const [themeInfo, deadline, myTeam, supportAll, teamProgress, unreadCount] = await Promise.all([
    getVisibleTheme(actor, event.id),
    getEffectiveDeadline(event.id),
    canTeam ? getMyActiveTeam(actor, event.id) : Promise.resolve(null),
    canSupport ? listEventSupportRequests(actor, event.id) : Promise.resolve([]),
    isManager ? listAllTeamProgress(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);
  const workspace = myTeam ? await getTeamWorkspace(actor, event.id, myTeam.team.id) : null;
  const teamMembersForForm = (myTeam?.members ?? []).map((m) => ({ userId: m.member.userId, fullName: m.fullName }));
  const memberNameById = new Map(teamMembersForForm.map((m) => [m.userId, m.fullName]));
  const teamNameById = new Map(teamProgress.map((t) => [t.teamId, t.teamName]));

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="jam" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{canSupport && !isManager ? "Game Jam destek masası" : "Game Jam süreci"}</h1>

      {/* TEMA & TESLİM TARİHİ KARTI */}
      <section className="px-card p-6 space-y-2 text-sm">
        <h2 className="text-xl font-bold">Yarışma teması ve teslim süresi</h2>
        {themeInfo.theme ? (
          <p className="text-lg font-bold">
            Tema: {themeInfo.theme}
            {!themeInfo.revealed && <span className="ml-2 font-mono text-xs text-muted">(Kilitli — organizatör önizlemesi)</span>}
          </p>
        ) : themeInfo.revealAt ? (
          <p className="text-muted">Tema {formatDateTR(themeInfo.revealAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} tarihinde otomatik açılacak.</p>
        ) : (
          <p className="text-muted">Tema henüz tanımlanmadı.</p>
        )}
        {deadline.effectiveDeadline && (
          <p className="font-mono text-xs text-muted">
            Teslim son tarihi: <strong>{formatDateTR(deadline.effectiveDeadline, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</strong>
            {deadline.extendedDeadline ? ` (Uzatıldı: ${deadline.extendedReason})` : ""}
          </p>
        )}
      </section>

      {/* ORGANİZATÖR: TEMA VE SÜRE YÖNETİMİ */}
      {isManager && (
        <section className="px-card p-6 space-y-6">
          <div>
            <h2 className="mb-3 text-xl font-bold">Tema ve açılış zamanı</h2>
            <SetThemeForm
              eventId={event.id}
              defaultTheme={themeInfo.theme ?? ""}
              defaultRevealAt={toLocalInput(themeInfo.revealAt)}
            />
          </div>
          <div className="border-t border-[var(--border)] pt-5">
            <h2 className="mb-3 text-xl font-bold">Teslim son tarihi</h2>
            <SetDeadlineForm eventId={event.id} defaultDeadline={toLocalInput(deadline.submissionDeadline)} />
          </div>
          <div className="border-t border-[var(--border)] pt-5">
            <h2 className="mb-3 text-xl font-bold">Gerekçeli süre uzatma</h2>
            <ExtendDeadlineForm eventId={event.id} />
          </div>
        </section>
      )}

      {/* ORGANİZATÖR: TÜM TAKIMLARIN İLERLEME ÖZETİ */}
      {isManager && (
        <section className="px-card p-6 space-y-3 text-sm">
          <h2 className="text-xl font-bold">Tüm takımların ilerleme özeti ({teamProgress.length})</h2>
          {teamProgress.length === 0 ? (
            <p className="text-muted">Henüz oluşturulmuş takım yok.</p>
          ) : (
            <div className="overflow-x-auto">
              <div className="relative overflow-x-auto"><table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[var(--border)]">
                    <th className="py-1.5 pr-3">Takım</th>
                    <th className="py-1.5 pr-3">Üye</th>
                    <th className="py-1.5 pr-3">GitHub</th>
                    <th className="py-1.5 pr-3">Görevler</th>
                    <th className="py-1.5 pr-3">Devlog</th>
                    <th className="py-1.5">Oyun durumu</th>
                  </tr>
                </thead>
                <tbody>
                  {teamProgress.map((t) => (
                    <tr key={t.teamId} className="border-b border-[var(--border)]">
                      <td className="py-2 pr-3 font-bold">{t.teamName}</td>
                      <td className="py-2 pr-3 font-mono">{t.memberCount}</td>
                      <td className="py-2 pr-3">
                        {t.githubRepoUrl ? (
                          <a href={t.githubRepoUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                            Depo ↗
                          </a>
                        ) : (
                          <span className="text-muted">Yok</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono">
                        {t.tasksDone}/{t.tasksTotal}
                      </td>
                      <td className="py-2 pr-3 font-mono">
                        {t.devlogCount}
                        {t.lastDevlogAt && (
                          <span className="ml-1 text-muted">
                            ({formatDateTR(t.lastDevlogAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })})
                          </span>
                        )}
                      </td>
                      <td className="py-2">
                        {t.gameTitle ? (
                          <span>
                            <strong>{t.gameTitle}</strong>{" "}
                            <span className="font-mono text-muted">
                              ({GAME_STATUS[t.gameStatus ?? ""] ?? t.gameStatus}{t.hasFinalVersion ? " · final ✓" : ""})
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted">Kayıt yok</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          )}
        </section>
      )}

      {/* KATILIMCI: TAKIM ÇALIŞMA ALANI */}
      {myTeam && workspace && (
        <>
          <section className="px-card p-6 space-y-4 text-sm">
            <h2 className="text-xl font-bold">Takım deposu — {myTeam.team.name}</h2>
            <SetGithubRepoForm eventId={event.id} teamId={myTeam.team.id} currentUrl={workspace.link?.githubRepoUrl} />
          </section>

          <section className="px-card p-6 space-y-4 text-sm">
            <h2 className="text-xl font-bold">Görev panosu ({workspace.tasks.length})</h2>
            <AddTaskForm eventId={event.id} teamId={myTeam.team.id} members={teamMembersForForm} />
            {workspace.tasks.length === 0 ? (
              <p className="text-muted">Henüz görev eklenmemiş.</p>
            ) : (
              <ul className="space-y-2 border-t border-[var(--border)] pt-3">
                {workspace.tasks.map((t) => {
                  const assigneeName = t.assigneeId ? memberNameById.get(t.assigneeId) : null;
                  return (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                      <div>
                        <strong>{t.title}</strong>
                        {assigneeName && (
                          <span className="ml-2 border border-[var(--border)] bg-surface-2 px-1.5 py-0.5 font-mono text-[11px]">
                            @{assigneeName}
                          </span>
                        )}
                        {t.description && <p className="text-xs text-muted">{t.description}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <TaskStatusControl eventId={event.id} teamId={myTeam.team.id} taskId={t.id} status={t.status} />
                        <DeleteTaskButton eventId={event.id} teamId={myTeam.team.id} taskId={t.id} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="px-card p-6 space-y-4 text-sm">
            <h2 className="text-xl font-bold">Devlog ({workspace.devlogs.length})</h2>
            <AddDevlogForm eventId={event.id} teamId={myTeam.team.id} />
            {workspace.devlogs.length > 0 && (
              <ul className="space-y-2 border-t border-[var(--border)] pt-3">
                {workspace.devlogs.map((d) => (
                  <li key={d.entry.id} className="border border-[var(--border)] bg-surface-2 p-3">
                    <div className="flex justify-between text-xs text-muted">
                      <strong>{d.authorName}</strong>
                      <span className="font-mono">{formatDateTR(d.entry.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line">{d.entry.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="px-card p-6 space-y-4 text-sm">
            <h2 className="text-xl font-bold">Mentor destek taleplerimiz ({workspace.support.length})</h2>
            <CreateSupportForm eventId={event.id} teamId={myTeam.team.id} />
            {workspace.support.length > 0 && (
              <ul className="space-y-2 border-t border-[var(--border)] pt-3">
                {workspace.support.map((s) => (
                  <li key={s.id} className="border border-[var(--border)] bg-surface-2 p-3 space-y-1">
                    <div className="flex justify-between">
                      <strong>{s.subject}</strong>
                      <span className="font-mono text-xs">{s.category} · {SUPPORT_STATUS[s.status] ?? s.status}</span>
                    </div>
                    <p>{s.body}</p>
                    {s.answer && <p className="border-t border-[var(--border)] pt-1 text-muted"><strong>Yanıt:</strong> {s.answer}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {canTeam && !isManager && !myTeam && (
        <p className="px-card p-6 text-sm text-muted">Takım çalışma alanı (görevler, devlog, destek) bir takıma atandığında açılır.</p>
      )}

      {/* ORGANİZATÖR & EĞİTMEN: DESTEK KUYRUĞU */}
      {canSupport && (
        <section className="px-card p-6 space-y-4 text-sm">
          <h2 className="text-xl font-bold">Takım destek talepleri ({supportAll.length})</h2>
          {supportAll.length === 0 ? (
            <p className="text-muted">Şu anda destek talebi bulunmuyor.</p>
          ) : (
            <ul className="space-y-3">
              {supportAll.map((s) => (
                <li key={s.id} className="border-2 border-[var(--border)] p-4 space-y-1">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <strong>{s.subject}</strong>
                      {teamNameById.get(s.teamId) && (
                        <span className="ml-2 font-mono text-xs text-muted">({teamNameById.get(s.teamId)})</span>
                      )}
                    </div>
                    <span className="font-mono text-xs">{s.category} · {SUPPORT_STATUS[s.status] ?? s.status}</span>
                  </div>
                  <p>{s.body}</p>
                  {s.answer ? (
                    <div className="border-t border-[var(--border)] pt-2">
                      <p className="text-muted"><strong>Yanıt:</strong> {s.answer}</p>
                      {s.status === "answered" && <CloseSupportButton eventId={event.id} requestId={s.id} />}
                    </div>
                  ) : (
                    <AnswerSupportForm eventId={event.id} requestId={s.id} />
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
