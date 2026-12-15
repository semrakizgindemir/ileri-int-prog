import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { env } from "@/lib/env";
import { getAttendanceMatrixAndHistory, getAttendanceReport, getMyAttendanceSummary } from "@/modules/attendance/service";
import { ManualAttendanceForm, NotifyLowAttendanceButton, QrCheckInForm, QrIssueForm } from "@/modules/attendance/ui/AttendanceForms";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yoklama — BAUNTEK Game Jam" };

const ST_SHORT: Record<string, string> = { present: "✓", late: "Geç", excused: "Maz.", absent: "✕" };
const ST_LABEL: Record<string, string> = { present: "Katıldı", late: "Geç", excused: "Mazeretli", absent: "Katılmadı" };

export default async function EventAttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ qr?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; yalnızca organizatör, eğitmen/yardımcı ve katılımcı erişir.
  const { user, actor } = await requireCan("attendance.access", { eventId: event.id });
  const canManage = can(actor, "attendance.manage", { eventId: event.id });
  const canCheckIn = can(actor, "attendance.checkin", { eventId: event.id });

  const [sessions, report, matrix, mine, unreadCount] = await Promise.all([
    canManage ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    canManage ? getAttendanceReport(actor, event.id) : Promise.resolve(null),
    canManage ? getAttendanceMatrixAndHistory(actor, event.id) : Promise.resolve(null),
    canCheckIn ? getMyAttendanceSummary(actor, event.id) : Promise.resolve(null),
    countUnreadNotifications(actor),
  ]);

  const atRiskCount = report ? report.rows.filter((r) => r.belowThreshold).length : 0;

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="yoklama" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{canManage ? "Yoklama ve devam takibi" : "QR Yoklama"}</h1>

      {canCheckIn && mine && (
        <section className="px-card p-6 space-y-2 text-sm">
          <h2 className="text-xl font-bold">Devam durumum</h2>
          <p className="font-mono">
            Katılım: <strong>{mine.attended}/{mine.totalSessions}</strong> · Oran:{" "}
            <strong className={mine.belowThreshold ? "text-danger" : ""}>
              {mine.rate !== null ? `%${mine.rate}` : "Henüz oturum yok"}
            </strong>{" "}
            (Sertifika eşiği: %{mine.minRate})
          </p>
          {mine.belowThreshold && (
            <p className="font-bold text-danger">Devam oranın sertifika eşiğinin altında. Sonraki oturumlara katılmayı unutma!</p>
          )}
        </section>
      )}

      {canCheckIn && (
        <section className="px-card p-6">
          <h2 className="mb-3 text-xl font-bold">QR kodu ile yoklama ver</h2>
          <QrCheckInForm eventId={event.id} initialToken={sp.qr} />
        </section>
      )}

      {canManage && report && matrix && (
        <>
          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Süreli QR üret (Projeksiyon & Tarama)</h2>
            <QrIssueForm eventId={event.id} eventSlug={event.slug} appUrl={env().APP_URL} sessions={sessions} />
          </section>

          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Manuel yoklama</h2>
            <ManualAttendanceForm eventId={event.id} sessions={sessions} participants={report.rows} />
          </section>

          <section className="px-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Katılımcı × Oturum matrisi (eşik: %{report.minRate}, oturum: {report.totalSessions})</h2>
              <NotifyLowAttendanceButton eventId={event.id} atRiskCount={atRiskCount} />
            </div>
            {report.rows.length === 0 ? (
              <p className="text-sm text-muted">Katılımcı yok.</p>
            ) : (
              <div className="overflow-x-auto">
                <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-[var(--border)]">
                      <th className="py-2 pr-3">Katılımcı</th>
                      {sessions.map((s, idx) => (
                        <th key={s.id} className="py-2 px-2 text-center font-mono text-xs" title={s.title}>O{idx + 1}</th>
                      ))}
                      <th className="py-2 pr-3 text-right">Katılım</th>
                      <th className="py-2 text-right">Oran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r) => (
                      <tr key={r.userId} className="border-b border-[var(--border)]">
                        <td className="py-2 pr-3 font-bold">{r.fullName}</td>
                        {sessions.map((s) => {
                          const st = matrix.statusMap[`${r.userId}:${s.id}`];
                          return (
                            <td key={s.id} className="py-2 px-2 text-center font-mono text-xs" title={st ? ST_LABEL[st] : "Kayıt yok"}>
                              {st ? ST_SHORT[st] ?? st : "—"}
                            </td>
                          );
                        })}
                        <td className="py-2 pr-3 text-right font-mono">{r.attended}/{r.totalSessions}</td>
                        <td className={`py-2 text-right font-mono font-bold ${r.belowThreshold ? "text-danger" : ""}`}>
                          %{r.rate}{r.belowThreshold ? " (Risk)" : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            )}
          </section>

          <section className="px-card p-6 space-y-3 text-sm">
            <h2 className="text-xl font-bold">Yoklama değişiklik geçmişi ({matrix.history.length})</h2>
            {matrix.history.length === 0 ? (
              <p className="text-muted">Henüz yoklama geçmişi kaydı yok.</p>
            ) : (
              <ul className="space-y-1.5">
                {matrix.history.map((h) => (
                  <li key={h.id} className="flex flex-wrap justify-between gap-2 border-b border-[var(--border)] py-1.5">
                    <span>
                      <strong>{h.participantName}</strong> ({h.sessionTitle}):{" "}
                      {h.previousStatus ? `${ST_LABEL[h.previousStatus] ?? h.previousStatus} → ` : ""}
                      <strong>{ST_LABEL[h.newStatus] ?? h.newStatus}</strong>
                      {h.reason ? ` — ${h.reason}` : ""}
                      <span className="ml-1 text-xs text-muted">({h.changedByName})</span>
                    </span>
                    <span className="font-mono text-xs text-muted">
                      {formatDateTR(h.changedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </EventShell>
  );
}
