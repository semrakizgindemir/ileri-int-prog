import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell, STATUS_BADGE } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { getMyAttendanceSummary } from "@/modules/attendance/service";
import { listMyCertificates } from "@/modules/certificates/service";
import { getMyCreativeInput } from "@/modules/creative/service";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getEffectiveDeadline, getVisibleTheme, listEventSupportRequests } from "@/modules/jam/service";
import { listMyJuryAssignments } from "@/modules/judging/service";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listMyPayroll } from "@/modules/payroll/service";
import { getEventReport } from "@/modules/reports/service";
import { getTeamSubmission } from "@/modules/submissions/service";
import { getMyActiveTeam } from "@/modules/teams/service";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";

export default async function EventPanelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Etkinlikte rolü olmayan herkes için 404: etkinliğin varlığı bile sızdırılmaz (kabul 07).
  const { user, actor } = await requireCan("event.panel.access", { eventId: event.id });
  const r = { eventId: event.id };
  const base = `/panel/etkinlik/${event.slug}`;

  const isOrg = can(actor, "event.manage", r);
  const isInstructor = !isOrg && can(actor, "training.teach", r);
  const isJuror = !isOrg && can(actor, "judging.score", r);
  const isParticipant = !isOrg && can(actor, "creative.submit", r);

  const [
    unreadCount,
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
  ] = await Promise.all([
    countUnreadNotifications(actor),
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
  ]);

  const mySub = myTeam ? await getTeamSubmission(actor, event.id, myTeam.team.id) : null;

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="genel" unreadCount={unreadCount}>
      <header className="px-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-pixel text-3xl font-bold">{event.name}</h1>
          <span className="font-mono text-xs text-muted">{event.year} · {STATUS_BADGE[event.status] ?? event.status}</span>
        </div>
        {event.tagline && <p className="mt-2 text-sm text-muted">{event.tagline}</p>}
      </header>

      {/* ORGANİZATÖR / SİSTEM YÖNETİCİSİ GENEL BAKIŞI */}
      {isOrg && orgReport && (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            {[
              ["Başvuru", orgReport.funnel.applications, `${base}/basvurular`],
              ["Onaylı Katılımcı", orgReport.funnel.confirmedParticipants, `${base}/kabul`],
              ["Takım", orgReport.funnel.teams, `${base}/takimlar`],
              ["Kesinleşen Oyun", orgReport.funnel.submittedGames, `${base}/oyun`],
              ["Yayınlanan Oyun", orgReport.funnel.publishedGames, `${base}/juri`],
              ["Geçerli Sertifika", orgReport.funnel.validCertificates, `${base}/sertifikalar`],
            ].map(([label, val, href]) => (
              <Link key={String(label)} href={String(href)} className="px-card px-card-hover p-4">
                <div className="font-mono text-xs text-muted">{label}</div>
                <div className="mt-1 font-pixel text-3xl font-bold">{val}</div>
              </Link>
            ))}
          </section>

          <section className="grid gap-4 sm:grid-cols-2 text-sm">
            <div className="px-card p-5 space-y-2">
              <h2 className="text-lg font-bold">Süreç durumu</h2>
              <p>Eğitim oturumu: <strong>{sessions.length}</strong></p>
              <p>Açık destek talebi: <strong>{supportQueue.filter((s) => s.status === "open").length}</strong></p>
              <p>
                Yarışma teması:{" "}
                <strong>{themeInfo?.configured ? (themeInfo.revealed ? "Açıklandı" : "Zamanlandı (kilitli)") : "Tanımlanmadı"}</strong>
              </p>
              {deadline?.effectiveDeadline && (
                <p>Teslim son tarihi: <strong>{formatDateTR(deadline.effectiveDeadline, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</strong></p>
              )}
            </div>
            <div className="px-card p-5 space-y-3">
              <h2 className="text-lg font-bold">Hızlı işlemler</h2>
              <div className="flex flex-wrap gap-2">
                <Link href={`${base}/basvurular`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">Başvuruları incele</Link>
                <Link href={`${base}/takimlar`} className="px-btn bg-surface px-3 py-1.5 text-xs">Takım oluştur</Link>
                <Link href={`${base}/duyurular`} className="px-btn bg-surface px-3 py-1.5 text-xs">Duyuru yayınla</Link>
                <Link href={`${base}/butce`} className="px-btn bg-surface px-3 py-1.5 text-xs">Bütçe & giderler</Link>
                <Link href={`${base}/ozet`} className="px-btn bg-surface px-3 py-1.5 text-xs">Raporlar</Link>
              </div>
            </div>
          </section>
        </>
      )}

      {/* EĞİTMEN / YARDIMCI EĞİTMEN ÇALIŞMA ALANI */}
      {isInstructor && (
        <section className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="px-card p-5 space-y-2">
            <h2 className="text-lg font-bold">Eğitim ve yoklama</h2>
            <p>Etkinlikteki eğitim oturumu: <strong>{sessions.length}</strong></p>
            <p>Açık destek talebi: <strong>{supportQueue.filter((s) => s.status === "open").length}</strong></p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`${base}/egitim`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">Oturumlar & Materyal</Link>
              <Link href={`${base}/yoklama`} className="px-btn bg-surface px-3 py-1.5 text-xs">Süreli QR Yoklama</Link>
              <Link href={`${base}/jam`} className="px-btn bg-surface px-3 py-1.5 text-xs">Destek Talepleri</Link>
            </div>
          </div>
          <div className="px-card p-5 space-y-2">
            <h2 className="text-lg font-bold">Hakediş özetim</h2>
            <p>Kayıtlı oturum: <strong>{myPayroll.length}</strong></p>
            <p>
              Toplam net hakediş:{" "}
              <strong className="font-mono">{myPayroll.reduce((s, x) => s + x.netAmount, 0).toFixed(2)} TL</strong>
            </p>
            <div className="pt-2">
              <Link href={`${base}/ucretler`} className="px-btn bg-surface px-3 py-1.5 text-xs">Hakedişlerimi gör →</Link>
            </div>
          </div>
        </section>
      )}

      {/* JÜRİ DEĞERLENDİRME MASASI */}
      {isJuror && (
        <section className="px-card p-6 space-y-3 text-sm">
          <h2 className="text-xl font-bold">Jüri değerlendirme özetim</h2>
          <p>Sana atanan oyun sayısı: <strong>{juryAssignments.length}</strong></p>
          <p className="text-muted">Atanan her oyunu oynayıp kriter bazlı puanlayabilir, yazılı geri bildirim bırakarak onaylayabilirsin.</p>
          <div className="pt-1 flex flex-wrap gap-3">
            <Link href={`${base}/juri`} className="px-btn bg-accent px-4 py-2 text-sm text-on-accent">Değerlendirme masasını aç →</Link>
            <Link href={`/etkinlik/${event.slug}/sonuclar`} className="px-btn bg-surface px-4 py-2 text-sm">Sonuç sayfası</Link>
          </div>
        </section>
      )}

      {/* KATILIMCI PORTALI */}
      {isParticipant && (
        <section className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="px-card p-5 space-y-2">
            <h2 className="text-lg font-bold">Kamp ilerlemem</h2>
            <p>
              Devam oranım:{" "}
              <strong className={myAttendance?.belowThreshold ? "text-danger" : ""}>
                {myAttendance?.rate !== null && myAttendance ? `%${myAttendance.rate} (${myAttendance.attended}/${myAttendance.totalSessions})` : "Henüz oturum yok"}
              </strong>
              {myAttendance?.belowThreshold && ` — Eşik altı (min %${myAttendance.minRate})!`}
            </p>
            <p>Yaratıcı girdim: <strong>{myCreative ? "Gönderildi ✓" : "Eksik — son tarihten önce doldur"}</strong></p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`${base}/yoklama`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">QR Yoklama Ver</Link>
              <Link href={`${base}/yaratici`} className="px-btn bg-surface px-3 py-1.5 text-xs">Yaratıcı Girdim</Link>
              <Link href={`${base}/egitim`} className="px-btn bg-surface px-3 py-1.5 text-xs">Eğitim Kampı</Link>
            </div>
          </div>

          <div className="px-card p-5 space-y-2">
            <h2 className="text-lg font-bold">Takım & Game Jam</h2>
            <p>Takımım: <strong>{myTeam ? `${myTeam.team.name} (${myTeam.members.length} kişi)` : "Henüz atanmadı"}</strong></p>
            <p>
              Yarışma teması:{" "}
              <strong>{themeInfo?.theme ? themeInfo.theme : themeInfo?.revealAt ? "Açılış bekleniyor" : "Duyurulmadı"}</strong>
            </p>
            <p>Oyun teslimim: <strong>{mySub?.game ? `${mySub.game.title} (${mySub.game.status})` : "Henüz kayıt yok"}</strong></p>
            <p>Sertifikalarım: <strong>{myCerts.length}</strong></p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`${base}/takimlar`} className="px-btn bg-surface px-3 py-1.5 text-xs">Takımım</Link>
              <Link href={`${base}/jam`} className="px-btn bg-surface px-3 py-1.5 text-xs">Game Jam Alanı</Link>
              <Link href={`${base}/oyun`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">Oyun Teslim</Link>
            </div>
          </div>
        </section>
      )}
    </EventShell>
  );
}
