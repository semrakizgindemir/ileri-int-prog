import { ChevronRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import SceneStrip from "@/components/panel/SceneStrip";
import { dailyCounts, gradeCounts } from "@/components/panel/stats";
import { BarRow, Card, Table } from "@/components/panel/ui";
import { relativeTR } from "@/lib/datetime";
import { getAdmissionOverview } from "@/modules/admissions/service";
import type { Actor } from "@/modules/identity/authorization";
import { PHASES } from "@/modules/events/progress";
import { getEffectiveDeadline, listAllTeamProgress, listEventSupportRequests } from "@/modules/jam/service";
import { getEventReport } from "@/modules/reports/service";
import { listApplicationsForReview } from "@/modules/selection/service";
import { listGamesForEvent } from "@/modules/submissions/service";
import { Lead, PhaseStrip, type Clock } from "./Lead";

/** Sahne gündüz körfez, gece rüzgârlı sırttır; açıklaması da görünüme göre değişir. */
const ByMode = ({ day, night }: { day: string; night: string }) => <><span className="only-day">{day}</span><span className="only-night">{night}</span></>;

/** Organizatör: her takım gündüz bir tekne, gece bir rüzgâr gülü. Yanıtlanmamış destek talebi olanın yelkeni iner, gülü durur. */
export default async function Organizer({ actor, event, base, phase, clock, now }: {
  actor: Actor; event: { id: string }; base: string; phase: number; clock: Clock; now: Date;
}) {
  const [report, applications, admission, games, support, progress, deadline] = await Promise.all([
    getEventReport(actor, event.id), listApplicationsForReview(actor, event.id), getAdmissionOverview(actor, event.id),
    listGamesForEvent(actor, event.id), listEventSupportRequests(actor, event.id), listAllTeamProgress(actor, event.id), getEffectiveDeadline(event.id),
  ]);
  const waiting = new Set(support.filter((s) => s.status === "open").map((s) => s.teamId));
  // Yardım bekleyenler hem sahnede hem listede başta durur; sahneye en çok 10 takım sığar.
  const teams = [...progress].sort((a, b) => Number(waiting.has(b.teamId)) - Number(waiting.has(a.teamId)));
  const stuck = teams.filter((t) => waiting.has(t.teamId)).length;

  const todo = ([
    [support.filter((s) => s.status === "open").length, "destek talebi yanıt bekliyor", `${base}/jam?sekme=destek`],
    [applications.filter((a) => a.studentStatus === "pending" && a.status !== "withdrawn").length, "transkript inceleme bekliyor", `${base}/basvurular?studentStatus=pending`],
    [admission.uninvitedAcceptedCount, "asil adaya davet gönderilmedi", `${base}/kabul`],
    [games.filter((g) => g.game.status === "submitted").length, "oyun yayın onayı bekliyor", `${base}/oyun`],
    // Kuyruk tüm sistem içindir; yalnızca onu yönetebilen kişiye iş olarak gösterilir.
    [actor.isSystemAdmin ? report.outbox.failed : 0, "e-posta gönderilemedi", "/panel/yonetim/eposta?status=failed"],
  ] as const).filter(([n]) => n > 0);

  const title = stuck > 0 ? `${stuck} takım yardım bekliyor` : todo[0] ? `${todo[0][0]} ${todo[0][1]}` : phase >= 5 ? "Etkinlik bitti" : teams.length > 0 ? "Bütün takımlar yolunda" : "Bekleyen iş yok";
  const end = deadline.effectiveDeadline;
  const daily = phase <= 1 ? dailyCounts(applications.map((a) => a.createdAt), now, 21) : [];
  const grades = phase <= 1 ? gradeCounts(applications.filter((a) => a.status !== "withdrawn").map((a) => a.grade)) : [];
  const f = report.funnel;

  return (
    <>
      <Lead
        title={title}
        note={teams.length > 0 ? (stuck > 0 ? <ByMode day="Yelkeni inik tekne, destek talebi yanıtlanmamış takım." night="Duran rüzgâr gülü, destek talebi yanıtlanmamış takım." /> : phase >= 5 ? "Takımlar ve oyunları aşağıda." : <ByMode day="Bütün teknelerin yelkeni açık." night="Bütün rüzgâr gülleri dönüyor." />) : `Etkinlik ${PHASES[phase]} aşamasında.`}
        clock={phase === 3 && end && end > now ? { at: end, label: "teslime kalan" } : clock}
      >
        {teams.length > 0
          ? <SceneStrip weather={stuck > 0 ? 2 : 5} boats={teams.slice(0, 10).map((t) => ({ label: t.teamName, href: waiting.has(t.teamId) ? `${base}/jam?sekme=destek` : `${base}/jam`, waiting: waiting.has(t.teamId) }))} label={`${teams.length} takımdan ${stuck} tanesi yardım bekliyor.`} />
          : <PhaseStrip phase={phase} />}
      </Lead>

      {teams.length > 0 && (
        <Table caption="Takımların durumu">
          <thead><tr><th scope="col">Takım</th><th scope="col">Biten iş</th><th scope="col" className="max-md:hidden">Son devlog</th><th scope="col" className="max-md:hidden">Oyun</th><th scope="col"><span className="sr-only">Durum</span></th></tr></thead>
          <tbody>
            {teams.map((t) => (
              <tr key={t.teamId} data-alarm={waiting.has(t.teamId)}>
                <td className="font-bold">{t.teamName}</td>
                <td>{t.tasksDone}/{t.tasksTotal}</td>
                <td className="max-md:hidden">{t.lastDevlogAt ? relativeTR(t.lastDevlogAt, now) : "Yok"}</td>
                <td className="max-md:hidden">{t.gameTitle ?? "Kayıt yok"}</td>
                <td className="text-right">{waiting.has(t.teamId) ? <Link href={`${base}/jam?sekme=destek`} className="btn btn-primary btn-sm" aria-label={`${t.teamName}: talebi yanıtla`}>Yanıtla</Link> : t.hasFinalVersion ? "Teslim edildi" : "Açık talep yok"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <div className="split">
        <section aria-labelledby="bekleyen">
          <h2 id="bekleyen" className="card-title">Sıradaki işler</h2>
          {todo.length === 0 ? <p className="flex items-center gap-2 py-3 text-muted"><CircleCheck aria-hidden className="size-5 text-ok" />Bekleyen iş yok.</p> : (
            <ul>
              {todo.map(([n, label, href]) => (
                <li key={label}><Link href={href} className="job"><b>{n}</b><span>{label}</span><ChevronRight aria-hidden className="ml-auto size-5 text-muted" /></Link></li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="sayilar">
          <h2 id="sayilar" className="card-title">Rakamlarla</h2>
          <ul>
            {([[f.applications, "başvuru", "basvurular"], [f.confirmedParticipants, "onaylı katılımcı", "kabul"], [f.teams, "takım", "takimlar"], [f.submittedGames, "kesinleşen oyun", "oyun"]] as const).map(([n, label, path]) => (
              <li key={label}><Link href={`${base}/${path}`} className="job"><b>{n}</b><span>{label}</span></Link></li>
            ))}
          </ul>
        </section>
      </div>

      {daily.length > 0 && applications.length > 0 && (
        <div className="split">
          <Card title="Günlük başvuru" description="Son 21 gün; her kare bir başvuru.">
            <div className="sq-chart" style={{ ["--c" as string]: `${Math.min(0.8, 9 / Math.max(1, ...daily.map((d) => d.count)))}rem` }} role="img" aria-label={`Son 21 günde ${daily.reduce((s, d) => s + d.count, 0)} başvuru`}>
              {daily.map((d) => <div key={d.key} title={`${d.label}: ${d.count} başvuru`}><i style={{ ["--n" as string]: d.count }} /></div>)}
            </div>
            <div className="mt-1.5 flex justify-between text-muted"><span>{daily[0]?.label}</span><span>Bugün</span></div>
          </Card>
          <Card title="Sınıf dağılımı" description="Geri çekilenler hariç.">
            <div className="space-y-3">{grades.map((g) => <BarRow key={g.label} label={g.label} value={g.count} max={Math.max(1, ...grades.map((x) => x.count))} />)}</div>
          </Card>
        </div>
      )}
    </>
  );
}
