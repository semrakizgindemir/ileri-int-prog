import { ExternalLink, LifeBuoy, ListTodo, Plus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GAME_STATUS } from "@/components/panel/labels";
import { Badge, Card, Empty, Facts, PageHeader, Stat, Table, Tabs, dateTime, dateTimeLong, pickTab, type Tone } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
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
import { SUPPORT_CATEGORY } from "@/modules/jam/labels";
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
import { getMyActiveTeam } from "@/modules/teams/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Game Jam — BAUNTEK Game Jam" };

const SUPPORT_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: "Açık", tone: "warn" },
  answered: { label: "Yanıtlandı", tone: "ok" },
  closed: { label: "Kapatıldı", tone: "neutral" },
};

export default async function EventJamPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sekme?: string }> }) {
  const { slug } = await params;
  const { sekme } = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; organizatör, eğitmen (destek) ve katılımcı erişir.
  const { actor } = await requireCan("jam.access", { eventId: event.id });
  const r = { eventId: event.id };
  const isManager = can(actor, "jam.manage", r);
  const canSupport = can(actor, "jam.support", r);
  const canTeam = can(actor, "team.access", r);

  const [themeInfo, deadline, myTeam, supportAll, teamProgress] = await Promise.all([
    getVisibleTheme(actor, event.id),
    getEffectiveDeadline(event.id),
    canTeam ? getMyActiveTeam(actor, event.id) : Promise.resolve(null),
    canSupport ? listEventSupportRequests(actor, event.id) : Promise.resolve([]),
    isManager ? listAllTeamProgress(actor, event.id) : Promise.resolve([]),
  ]);
  const workspace = myTeam ? await getTeamWorkspace(actor, event.id, myTeam.team.id) : null;
  const teamMembersForForm = (myTeam?.members ?? []).map((m) => ({ userId: m.member.userId, fullName: m.fullName }));
  const memberNameById = new Map(teamMembersForForm.map((m) => [m.userId, m.fullName]));
  const teamNameById = new Map(teamProgress.map((t) => [t.teamId, t.teamName]));

  const base = `/panel/etkinlik/${event.slug}/jam`;
  const openCount = supportAll.filter((s) => s.status === "open").length;
  const deadlineText = deadline.effectiveDeadline ? formatDateTR(deadline.effectiveDeadline, dateTimeLong) : "Belirlenmedi";

  const supportQueue = (
    <Card title="Destek talepleri" flush>
      {supportAll.length === 0 ? <Empty title="Destek talebi yok" icon={<LifeBuoy aria-hidden />}>Takımlar yardım istediğinde burada listelenir.</Empty> : (
        <ul className="divide-y divide-line">
          {supportAll.map((s) => (
            <li key={s.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4">
              <div className="min-w-0 flex-1 basis-80">
                <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{s.subject}</h3><Badge tone={SUPPORT_STATUS[s.status]?.tone}>{SUPPORT_STATUS[s.status]?.label ?? s.status}</Badge></div>
                <p className="hint">{[teamNameById.get(s.teamId), SUPPORT_CATEGORY[s.category] ?? s.category].filter(Boolean).join(" · ")}</p>
                <p className="mt-1.5">{s.body}</p>
                {s.answer && <p className="mt-2 border-l-2 border-line pl-3 text-muted">{s.answer}</p>}
              </div>
              {!s.answer
                ? <Modal className="btn btn-sm" trigger="Yanıtla" triggerLabel={`${s.subject}: yanıtla`} title={s.subject} description={s.body}><AnswerSupportForm eventId={event.id} requestId={s.id} /></Modal>
                : s.status === "answered" && <CloseSupportButton eventId={event.id} requestId={s.id} />}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  /* ---------- Organizatör ---------- */
  if (isManager) {
    const tab = pickTab(sekme, ["ilerleme", "tema", "destek"]);
    return (
      <>
        <PageHeader title="Jam süreci" description="Tema açılışı, teslim süresi, takım ilerlemesi ve destek talepleri." />
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Tema" value={themeInfo.theme ?? "—"} sub={!themeInfo.configured ? "Tanımlanmadı" : themeInfo.revealed ? "Katılımcılara açıklandı" : themeInfo.revealAt ? `Kilitli, ${formatDateTR(themeInfo.revealAt, dateTime)} tarihinde açılacak` : "Kilitli"} />
          <Stat label="Teslim son tarihi" value={deadline.effectiveDeadline ? formatDateTR(deadline.effectiveDeadline, dateTime) : "—"} sub={deadline.extendedDeadline ? `Uzatıldı: ${deadline.extendedReason}` : undefined} />
          <Stat label="Açık destek talebi" value={openCount} tone={openCount > 0 ? "warn" : undefined} href={`${base}?sekme=destek`} />
        </div>
        <Tabs label="Jam bölümleri" base={base} active={tab} items={[{ key: "ilerleme", label: "Takım ilerlemesi", count: teamProgress.length }, { key: "tema", label: "Tema ve süre" }, { key: "destek", label: "Destek talepleri", count: openCount }]} />

        {tab === "ilerleme" && (
          <Card title="Tüm takımların ilerleme özeti" flush>
            {teamProgress.length === 0 ? <Empty title="Henüz takım yok" icon={<UsersRound aria-hidden />}>Takımlar sayfasından dağıtımı uygula.</Empty> : (
              <Table caption="Takımların ilerlemesi">
                <thead><tr><th scope="col">Takım</th><th scope="col">Oyun</th><th scope="col" className="num">Görev</th><th scope="col">Devlog</th><th scope="col">GitHub</th></tr></thead>
                <tbody>
                  {teamProgress.map((t) => (
                    <tr key={t.teamId}>
                      <td><div className="font-medium">{t.teamName}</div><div className="hint">{t.memberCount} üye</div></td>
                      <td>
                        {t.gameTitle ? <><div>{t.gameTitle}{t.hasFinalVersion && <span className="hint"> · kesin sürüm var</span>}</div><Badge tone={GAME_STATUS[t.gameStatus ?? ""]?.tone}>{GAME_STATUS[t.gameStatus ?? ""]?.label ?? t.gameStatus}</Badge></> : <span className="text-muted">Kayıt yok</span>}
                      </td>
                      <td className="num">{t.tasksDone}/{t.tasksTotal}</td>
                      <td>{t.devlogCount}{t.lastDevlogAt && <div className="hint">son {formatDateTR(t.lastDevlogAt, dateTime)}</div>}</td>
                      <td>{t.githubRepoUrl ? <a href={t.githubRepoUrl} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5">Depo<ExternalLink aria-hidden className="size-3.5" /></a> : <span className="text-muted">Yok</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        )}
        {tab === "tema" && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card title="Tema ve açılış zamanı" description="Açılış zamanına kadar katılımcılar temayı göremez.">
              <SetThemeForm eventId={event.id} defaultTheme={themeInfo.theme ?? ""} defaultRevealAt={toLocalInput(themeInfo.revealAt)} />
            </Card>
            <div className="space-y-6">
              <Card title="Teslim son tarihi"><SetDeadlineForm eventId={event.id} defaultDeadline={toLocalInput(deadline.submissionDeadline)} /></Card>
              <Card title="Süre uzatma" description="Gerekçe tüm takımlara gösterilir."><ExtendDeadlineForm eventId={event.id} /></Card>
            </div>
          </div>
        )}
        {tab === "destek" && supportQueue}
      </>
    );
  }

  /* ---------- Eğitmen: yalnızca destek kuyruğu ---------- */
  if (canSupport) {
    return (
      <>
        <PageHeader title="Destek talepleri" description={`${openCount} açık talep. Teslim son tarihi: ${deadlineText}`} />
        {supportQueue}
      </>
    );
  }

  /* ---------- Katılımcı ---------- */
  const tab = pickTab(sekme, ["gorevler", "devlog", "destek"]);
  const teamId = myTeam?.team.id;
  return (
    <>
      <PageHeader title="Game Jam alanım" description={myTeam?.team.name} />
      <Card>
        <Facts cols={3} items={[
          ["Tema", themeInfo.theme ?? (themeInfo.revealAt ? `${formatDateTR(themeInfo.revealAt, dateTime)} tarihinde açılacak` : "Henüz açıklanmadı")],
          ["Teslim son tarihi", <>{deadlineText}{deadline.extendedDeadline && <span className="block hint font-normal">Uzatıldı: {deadline.extendedReason}</span>}</>],
          ["GitHub deposu", workspace && teamId ? (
            <span className="flex flex-wrap items-center gap-2">
              {workspace.link?.githubRepoUrl ? <a href={workspace.link.githubRepoUrl} target="_blank" rel="noopener noreferrer" className="link">Depoyu aç</a> : <span className="font-normal text-muted">Eklenmedi</span>}
              <Modal size="sm" className="btn btn-ghost btn-sm" trigger={workspace.link?.githubRepoUrl ? "Değiştir" : "Ekle"} triggerLabel="GitHub deposunu düzenle" title="GitHub deposu"><SetGithubRepoForm eventId={event.id} teamId={teamId} currentUrl={workspace.link?.githubRepoUrl} /></Modal>
            </span>
          ) : "—"],
        ]} />
      </Card>

      {!workspace || !teamId ? (
        <Card><Empty title="Henüz bir takımda değilsin" icon={<UsersRound aria-hidden />}>Görevler, devlog ve destek bir takıma atandığında açılır.</Empty></Card>
      ) : (
        <>
          <Tabs label="Takım çalışma alanı" base={base} active={tab} items={[{ key: "gorevler", label: "Görevler", count: workspace.tasks.length }, { key: "devlog", label: "Devlog", count: workspace.devlogs.length }, { key: "destek", label: "Mentor desteği", count: workspace.support.length }]} />

          {tab === "gorevler" && (
            <Card title="Görevler" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Yeni görev</>} title="Yeni görev"><AddTaskForm eventId={event.id} teamId={teamId} members={teamMembersForForm} /></Modal>}>
              {workspace.tasks.length === 0 ? <Empty title="Henüz görev yok" icon={<ListTodo aria-hidden />}>İşleri görevlere bölüp takım arkadaşlarına ata.</Empty> : (
                <ul className="divide-y divide-line">
                  {workspace.tasks.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                      <div className="min-w-0 flex-1 basis-60">
                        <div className={t.status === "done" ? "text-muted line-through" : "font-medium"}>{t.title}</div>
                        {t.description && <p className="hint">{t.description}</p>}
                      </div>
                      <span className="hint">{(t.assigneeId && memberNameById.get(t.assigneeId)) || "Atanmadı"}</span>
                      <TaskStatusControl eventId={event.id} teamId={teamId} taskId={t.id} status={t.status} />
                      <DeleteTaskButton eventId={event.id} teamId={teamId} taskId={t.id} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {tab === "devlog" && (
            <>
              <Card title="Yeni devlog"><AddDevlogForm eventId={event.id} teamId={teamId} /></Card>
              {workspace.devlogs.length > 0 && (
                <Card title="Devlog" flush>
                  <ul className="divide-y divide-line">
                    {workspace.devlogs.map((d) => (
                      <li key={d.entry.id} className="px-5 py-4">
                        <p className="flex justify-between gap-3 hint"><span className="font-medium text-fg">{d.authorName}</span><span>{formatDateTR(d.entry.createdAt, dateTime)}</span></p>
                        <p className="mt-1 whitespace-pre-line">{d.entry.body}</p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          )}

          {tab === "destek" && (
            <Card title="Mentor desteği" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Destek iste</>} title="Destek iste"><CreateSupportForm eventId={event.id} teamId={teamId} /></Modal>}>
              {workspace.support.length === 0 ? <Empty title="Destek talebin yok" icon={<LifeBuoy aria-hidden />}>Takıldığınız yerde mentorlardan yardım isteyin.</Empty> : (
                <ul className="divide-y divide-line">
                  {workspace.support.map((s) => (
                    <li key={s.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{s.subject}</h3><Badge tone={SUPPORT_STATUS[s.status]?.tone}>{SUPPORT_STATUS[s.status]?.label ?? s.status}</Badge></div>
                      <p className="hint">{SUPPORT_CATEGORY[s.category] ?? s.category}</p>
                      <p className="mt-1.5">{s.body}</p>
                      {s.answer && <p className="mt-2 border-l-2 border-line pl-3 text-muted">{s.answer}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </>
      )}
    </>
  );
}
