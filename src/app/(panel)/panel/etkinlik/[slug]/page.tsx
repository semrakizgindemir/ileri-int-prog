import { ChevronRight, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EVENT_STATUS, GAME_STATUS } from "@/components/panel/labels";
import { Badge, Card, Facts, PageHeader, Stat, dateTime } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { formatTL } from "@/lib/money";
import { getMyAttendanceSummary } from "@/modules/attendance/service";
import { listMyCertificates } from "@/modules/certificates/service";
import { getMyCreativeInput } from "@/modules/creative/service";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getEffectiveDeadline, getVisibleTheme, listEventSupportRequests } from "@/modules/jam/service";
import { listMyJuryAssignments } from "@/modules/judging/service";
import { listMyPayroll } from "@/modules/payroll/service";
import { getEventReport } from "@/modules/reports/service";
import { getAdmissionOverview } from "@/modules/admissions/service";
import { listApplicationsForReview } from "@/modules/selection/service";
import { getTeamSubmission, listGamesForEvent } from "@/modules/submissions/service";
import { getMyActiveTeam } from "@/modules/teams/service";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Etkinlik paneli — BAUNTEK Game Jam" };

export default async function EventPanelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Etkinlikte rolü olmayan herkes için 404: etkinliğin varlığı bile sızdırılmaz (kabul 07).
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const r = { eventId: event.id };
  const base = `/panel/etkinlik/${event.slug}`;

  const isOrg = can(actor, "event.manage", r);
  const isInstructor = !isOrg && can(actor, "training.teach", r);
  const isJuror = !isOrg && can(actor, "judging.score", r);
  const isParticipant = !isOrg && can(actor, "creative.submit", r);

  const [
    orgReport,
    sessions,
    myPayroll,
    supportQueue,
    juryAssignments,
    myAttendance,
    myCreative,
    myTeam,
    themeInfo,
    deadline,
    myCerts,
    applications,
    admission,
    games,
  ] = await Promise.all([
    isOrg ? getEventReport(actor, event.id) : Promise.resolve(null),
    isOrg || isInstructor || isParticipant ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    isInstructor ? listMyPayroll(actor, event.id) : Promise.resolve([]),
    isInstructor || isOrg ? listEventSupportRequests(actor, event.id) : Promise.resolve([]),
    isJuror ? listMyJuryAssignments(actor, event.id) : Promise.resolve([]),
    isParticipant ? getMyAttendanceSummary(actor, event.id) : Promise.resolve(null),
    isParticipant ? getMyCreativeInput(actor, event.id) : Promise.resolve(null),
    isParticipant ? getMyActiveTeam(actor, event.id) : Promise.resolve(null),
    isOrg || isParticipant ? getVisibleTheme(actor, event.id) : Promise.resolve(null),
    isOrg || isParticipant ? getEffectiveDeadline(event.id) : Promise.resolve(null),
    listMyCertificates(actor, event.id),
    isOrg ? listApplicationsForReview(actor, event.id) : Promise.resolve([]),
    isOrg ? getAdmissionOverview(actor, event.id) : Promise.resolve(null),
    isOrg ? listGamesForEvent(actor, event.id) : Promise.resolve([]),
  ]);

  const mySub = myTeam ? await getTeamSubmission(actor, event.id, myTeam.team.id) : null;

  const openSupport = supportQueue.filter((s) => s.status === "open").length;

  // Organizatörün bekleyen işleri: yalnızca sayısı sıfırdan büyük olanlar gösterilir.
  const todo = isOrg
    ? ([
        [applications.filter((a) => a.studentStatus === "pending" && a.status !== "withdrawn").length, "transkript inceleme bekliyor", `${base}/basvurular?studentStatus=pending`],
        [admission?.uninvitedAcceptedCount ?? 0, "asil adaya davet gönderilmedi", `${base}/kabul`],
        [games.filter((g) => g.game.status === "submitted").length, "oyun yayın onayı bekliyor", `${base}/oyun`],
        [openSupport, "destek talebi yanıt bekliyor", `${base}/jam?sekme=destek`],
        // Kuyruk tüm sistem içindir; yalnızca onu yönetebilen kişiye iş olarak gösterilir.
        [actor.isSystemAdmin ? orgReport?.outbox.failed ?? 0 : 0, "e-posta gönderilemedi", "/panel/yonetim/eposta?status=failed"],
      ] as const).filter(([n]) => n > 0)
    : [];
  const themeText = themeInfo?.theme && themeInfo.revealed ? themeInfo.theme : themeInfo?.revealAt ? `${formatDateTR(themeInfo.revealAt, dateTime)} tarihinde açılacak` : "Tanımlanmadı";
  const deadlineText = deadline?.effectiveDeadline ? formatDateTR(deadline.effectiveDeadline, dateTime) : "Belirlenmedi";

  return (
    <>
      <PageHeader
        title={event.name}
        description={event.tagline}
        badge={<Badge tone={EVENT_STATUS[event.status]?.tone}>{EVENT_STATUS[event.status]?.label ?? event.status}</Badge>}
      />

      {isOrg && orgReport && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Başvuru" value={orgReport.funnel.applications} sub={`${orgReport.funnel.verifiedStudents} doğrulanmış öğrenci`} href={`${base}/basvurular`} />
            <Stat label="Onaylı katılımcı" value={orgReport.funnel.confirmedParticipants} sub={`${orgReport.funnel.accepted} kabul`} href={`${base}/kabul`} />
            <Stat label="Takım" value={orgReport.funnel.teams} href={`${base}/takimlar`} />
            <Stat label="Kesinleşen oyun" value={orgReport.funnel.submittedGames} sub={`${orgReport.funnel.publishedGames} yayında`} href={`${base}/oyun`} />
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Card title="Bekleyen işler" flush={todo.length > 0}>
              {todo.length === 0 ? (
                <p className="flex items-center gap-2 text-muted"><CircleCheck aria-hidden className="size-4 text-ok" />Bekleyen iş yok.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {todo.map(([n, label, href]) => (
                    <li key={label}>
                      <Link href={href} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2/50">
                        <span className="badge plain badge-warn min-w-7 justify-center">{n}</span>
                        <span className="flex-1">{label}</span>
                        <ChevronRight aria-hidden className="size-4 text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Süreç">
              <Facts cols={1} items={[
                ["Eğitim oturumu", sessions.length],
                ["Yarışma teması", themeInfo?.configured ? (themeInfo.revealed ? `Açıklandı: ${themeInfo.theme}` : "Kilitli, açılışı bekliyor") : "Tanımlanmadı"],
                ["Teslim son tarihi", deadlineText],
                ["Geçerli sertifika", orgReport.funnel.validCertificates],
              ]} />
            </Card>
          </div>
        </>
      )}

      {isInstructor && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Eğitim oturumu" value={sessions.length} href={`${base}/egitim`} />
            <Stat label="Açık destek talebi" value={openSupport} tone={openSupport > 0 ? "warn" : undefined} href={`${base}/jam`} />
            <Stat label="Net hakedişim" value={formatTL(myPayroll.reduce((s, x) => s + x.netAmount, 0))} sub={`${myPayroll.length} kayıt`} href={`${base}/ucretler`} />
          </div>
          <Card title="Sıradaki adım" actions={<Link href={`${base}/yoklama`} className="btn btn-primary btn-sm">QR yoklama başlat</Link>}>
            <p className="text-muted">Oturum başladığında yoklama kodu üretip ekrana yansıt. Materyalleri ve soruları Eğitim kampı sayfasından yönetebilirsin.</p>
          </Card>
        </>
      )}

      {isJuror && (
        <Card title="Değerlendirmen" actions={<Link href={`${base}/juri`} className="btn btn-primary btn-sm">Değerlendirmeye geç</Link>}>
          <Facts cols={3} items={[
            ["Atanan oyun", juryAssignments.length],
            ["Nasıl çalışır", "Oyunu oyna, kriterleri puanla, geri bildirim yazıp onayla."],
            ["Sonuçlar", <Link key="s" href={`/etkinlik/${event.slug}/sonuclar`} className="link">Sonuç sayfası</Link>],
          ]} />
        </Card>
      )}

      {isParticipant && (
        <>
          {!myCreative && (
            <div className="notice notice-warn items-center">
              <p className="min-w-0 flex-1">Yaratıcı girdilerini henüz göndermedin. Yarışma başlamadan önce tamamlaman gerekiyor.</p>
              <Link href={`${base}/yaratici`} className="btn btn-sm">Tamamla</Link>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat
              label="Devam oranım"
              value={myAttendance && myAttendance.rate !== null ? `%${myAttendance.rate}` : "—"}
              sub={myAttendance && myAttendance.rate !== null ? `${myAttendance.attended}/${myAttendance.totalSessions} oturum, sertifika için en az %${myAttendance.minRate}` : "Henüz oturum yok"}
              tone={myAttendance?.belowThreshold ? "danger" : undefined}
              href={`${base}/yoklama`}
            />
            <Stat label="Takımım" value={myTeam ? myTeam.team.name : "—"} sub={myTeam ? `${myTeam.members.length} kişi` : "Henüz atanmadı"} href={`${base}/takimlar`} />
            <Stat label="Oyunumuz" value={mySub?.game ? mySub.game.title : "—"} sub={mySub?.game ? GAME_STATUS[mySub.game.status]?.label ?? mySub.game.status : "Henüz kayıt yok"} href={`${base}/oyun`} />
          </div>
          <Card title="Game Jam" actions={<Link href={`${base}/jam`} className="btn btn-primary btn-sm">Game Jam alanını aç</Link>}>
            <Facts cols={3} items={[["Tema", themeText], ["Teslim son tarihi", deadlineText], ["Sertifikalarım", myCerts.length]]} />
          </Card>
        </>
      )}
    </>
  );
}
