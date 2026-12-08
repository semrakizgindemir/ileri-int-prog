import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAttendanceReport } from "@/modules/attendance/service";
import { ManualAttendanceForm, QrCheckInForm, QrIssueForm } from "@/modules/attendance/ui/AttendanceForms";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yoklama — BAUNTEK Game Jam" };

export default async function EventAttendancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const canManage = can(actor, "attendance.manage", { eventId: event.id });
  const canCheckIn = can(actor, "attendance.checkin", { eventId: event.id });

  const [sessions, report] = await Promise.all([
    canManage ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    canManage ? getAttendanceReport(actor, event.id) : Promise.resolve(null),
  ]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Yoklama</h1>

      {canCheckIn && (
        <section className="px-card p-6">
          <h2 className="mb-3 text-xl font-bold">QR ile yoklama ver</h2>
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
    </main>
  );
}
