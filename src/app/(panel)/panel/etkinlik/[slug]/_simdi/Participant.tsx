import Link from "next/link";
import SceneStrip from "@/components/panel/SceneStrip";
import { Facts, dateTime } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import type { Actor } from "@/modules/identity/authorization";
import { getMyAttendanceSummary } from "@/modules/attendance/service";
import { getMyCreativeInput } from "@/modules/creative/service";
import { getEffectiveDeadline, getTeamWorkspace, getVisibleTheme } from "@/modules/jam/service";
import { getTeamSubmission } from "@/modules/submissions/service";
import { getMyActiveTeam } from "@/modules/teams/service";
import { listTrainingSessions } from "@/modules/training/service";
import { Lead, PhaseStrip, type Clock } from "./Lead";
import TaskRow from "./TaskRow";

/** Katılımcı: takımın işleri bayrak olur, biten her işte dinozor ilerler. */
export default async function Participant({ actor, event, base, phase, clock, now }: {
  actor: Actor; event: { id: string }; base: string; phase: number; clock: Clock; now: Date;
}) {
  const [team, creative, attendance, theme, deadline, sessions] = await Promise.all([
    getMyActiveTeam(actor, event.id), getMyCreativeInput(actor, event.id), getMyAttendanceSummary(actor, event.id),
    getVisibleTheme(actor, event.id), getEffectiveDeadline(event.id), listTrainingSessions(actor, event.id),
  ]);
  const [work, submission] = team
    ? await Promise.all([getTeamWorkspace(actor, event.id, team.team.id), getTeamSubmission(actor, event.id, team.team.id)])
    : [null, null];

  const tasks = work?.tasks ?? [], left = tasks.filter((t) => t.status !== "done");
  const current = left.find((t) => t.status === "doing") ?? left[0];
  const names = new Map((team?.members ?? []).map((m) => [m.member.userId, m.fullName]));
  const who = (id: string | null) => (id === actor.userId ? "Sen" : (id && names.get(id)) || "Atanmadı");
  const delivered = !!submission?.game?.finalVersionId;
  const end = deadline.effectiveDeadline, open = !end || end > now;

  const [title, note] = !team
    ? !creative && phase < 3
      ? ["Yaratıcı girdilerini gönder", "Takımın bu girdilerle kurulacak temayı ve renkleri belirler."]
      : ["Takımın henüz kurulmadı", "Organizatör takımları dağıtınca işlerin burada görünür."]
    : current
      ? [current.title, `${current.assigneeId === actor.userId ? "Sıradaki iş sende." : current.assigneeId ? `Sıradaki iş, yapan ${who(current.assigneeId)}.` : "Sıradaki iş, henüz kimseye atanmadı."} ${left.length} iş kaldı.`]
      : delivered
        ? ["Oyununuz teslim edildi", open ? "Süre bitene kadar yeni sürüm yükleyebilirsiniz." : "Teslim süresi bitti."]
        : !open
          ? ["Teslim süresi bitti", "Kesinleşen bir sürüm görünmüyor. Organizatöre yaz."]
          : tasks.length === 0
            ? ["İlk işinizi yazın", "Oyunu işlere bölün, kimin ne yaptığı burada görünsün."]
            : ["Oyununuzu yükleyin", "Bütün işler bitti, yağmur dindi."];

  const agenda = [
    ...sessions.filter((s) => s.startsAt > now).map((s) => ({ at: s.startsAt, label: s.title })),
    ...(theme.revealAt && !theme.revealed ? [{ at: theme.revealAt, label: "Tema açıklanıyor" }] : []),
    ...(end && open ? [{ at: end, label: "Oyun teslimi bitiyor" }] : []),
  ].sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 4);

  return (
    <>
      <Lead title={title} note={note} clock={team && end && open ? { at: end, label: "teslime kalan" } : clock}>
        {tasks.length > 0
          ? <SceneStrip weather={left.length > 0 ? 3 : 4} flags={[...tasks].sort((a, b) => Number(b.status === "done") - Number(a.status === "done")).map((t) => ({ label: t.title, on: t.status === "done" }))} label={`${tasks.length} işten ${tasks.length - left.length} tanesi bitti. Her bayrak bir iş.`} />
          : <PhaseStrip phase={phase} />}
      </Lead>
      {team && !creative && open && <p className="notice notice-warn"><span className="flex-1">Yaratıcı girdilerini henüz göndermedin.</span><Link href={`${base}/yaratici`} className="link">Tamamla</Link></p>}
      <div className="split">
        <section aria-labelledby="isler">
          <h2 id="isler" className="card-title">{team ? `${team.team.name}: işler` : "Şimdi yapabileceklerin"}</h2>
          {tasks.length > 0 && team && (
            <ul>{tasks.map((t) => <TaskRow key={t.id} eventId={event.id} teamId={team.team.id} task={{ id: t.id, title: t.title, status: t.status, who: who(t.assigneeId) }} />)}</ul>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {team ? (
              <>
                <Link href={`${base}/oyun`} className={`btn ${tasks.length > 0 && left.length === 0 && !delivered ? "btn-primary" : ""}`}>{delivered ? "Oyunumuzu aç" : "Oyunu yükle"}</Link>
                {open && <Link href={`${base}/jam`} className={`btn ${tasks.length === 0 ? "btn-primary" : ""}`}>İş ekle</Link>}
                {open && <Link href={`${base}/jam?sekme=destek`} className="btn">Destek iste</Link>}
                {!open && <Link href={`${base}/sertifikalar`} className="btn">Sertifikalarım</Link>}
              </>
            ) : (
              <>
                {!creative && <Link href={`${base}/yaratici`} className="btn btn-primary">Yaratıcı girdilerimi yaz</Link>}
                <Link href={`${base}/egitim`} className="btn">Eğitim programına bak</Link>
              </>
            )}
          </div>
        </section>
        <section aria-labelledby="program">
          <h2 id="program" className="card-title">Sırada ne var</h2>
          {agenda.length === 0 ? <p className="py-3 text-muted">Yaklaşan bir tarih yok.</p> : (
            <ul className="agenda">{agenda.map((a) => <li key={`${a.label}${a.at.getTime()}`}><b>{formatDateTR(a.at, dateTime)}</b><span>{a.label}</span></li>)}</ul>
          )}
          <div className="mt-6">
            <Facts items={[
              ["Tema", theme.theme ?? "Henüz açıklanmadı"],
              ["Devam oranım", attendance && attendance.rate !== null ? <span key="d" className={attendance.belowThreshold ? "text-danger" : ""}>%{attendance.rate}, belge için en az %{attendance.minRate}</span> : "Henüz oturum yok"],
            ]} />
          </div>
        </section>
      </div>
    </>
  );
}
