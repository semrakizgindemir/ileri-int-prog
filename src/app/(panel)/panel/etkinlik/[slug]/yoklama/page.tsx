import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { getAttendanceReport, getMyAttendanceSummary } from "@/modules/attendance/service";
import { ManualAttendanceForm, QrCheckInForm, QrIssueForm } from "@/modules/attendance/ui/AttendanceForms";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yoklama — BAUNTEK Game Jam" };

export default async function EventAttendancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; yalnızca organizatör, eğitmen/yardımcı ve katılımcı erişir.
  const { user, actor } = await requireCan("attendance.access", { eventId: event.id });
  const canManage = can(actor, "attendance.manage", { eventId: event.id });
  const canCheckIn = can(actor, "attendance.checkin", { eventId: event.id });

  const [sessions, report, mine, unreadCount] = await Promise.all([
    canManage ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    canManage ? getAttendanceReport(actor, event.id) : Promise.resolve(null),
    canCheckIn ? getMyAttendanceSummary(actor, event.id) : Promise.resolve(null),
    countUnreadNotifications(actor),
  ]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="yoklama" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{canManage ? "Yoklama ve devam takibi" : "QR Yoklama"}</h1>

      {canCheckIn && mine && (
        <section className="px-card p-6 space-y-2 text-sm">
          <h2 className="text-xl font-bold">Devam durumum</h2>
          <p className="font-mono">
            Katılım: <strong>{mine.attended}/{mine.totalSessions}</strong> · Oran:{" "}
            <strong className={mine.belowThreshold ? "text-red-700" : ""}>
              {mine.rate !== null ? `%${mine.rate}` : "Henüz oturum yok"}
            </strong>{" "}
            (Sertifika eşiği: %{mine.minRate})
          </p>
          {mine.belowThreshold && (
            <p className="font-bold text-red-700">Devam oranın sertifika eşiğinin altında. Sonraki oturumlara katılmayı unutma!</p>
          )}
        </section>
      )}

      {canCheckIn && (
        <section className="px-card p-6">
          <h2 className="mb-3 text-xl font-bold">QR kodu ile yoklama ver</h2>
          <QrCheckInForm eventId={event.id} />
        </section>
      )}

      {canManage && report && (
        <>
          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Süreli QR üret</h2>
            <QrIssueForm eventId={event.id} sessions={sessions} />
          </section>

          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Manuel yoklama</h2>
            <ManualAttendanceForm eventId={event.id} sessions={sessions} participants={report.rows} />
          </section>

          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Devam oranı (eşik: %{report.minRate}, oturum: {report.totalSessions})</h2>
            {report.rows.length === 0 ? (
              <p className="text-sm text-muted">Katılımcı yok.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-[var(--border)]">
                    <th className="py-2 pr-3">Katılımcı</th>
                    <th className="py-2 pr-3">Katılım</th>
                    <th className="py-2">Oran</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => (
                    <tr key={r.userId} className="border-b border-[var(--border)]">
                      <td className="py-2 pr-3 font-bold">{r.fullName}</td>
                      <td className="py-2 pr-3 font-mono">{r.attended}/{r.totalSessions}</td>
                      <td className={`py-2 font-mono font-bold ${r.belowThreshold ? "text-red-700" : ""}`}>
                        %{r.rate}{r.belowThreshold ? " (Eşik altı)" : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </EventShell>
  );
}
