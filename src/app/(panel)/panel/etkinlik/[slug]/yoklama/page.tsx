import { ArrowRight, History, PenLine, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Empty, PageHeader, Stat, Table, Tabs, dateTime, pickTab, paged } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import { formatDateTR } from "@/lib/datetime";
import { env } from "@/lib/env";
import { getAttendanceMatrixAndHistory, getAttendanceReport, getMyAttendanceSummary } from "@/modules/attendance/service";
import { ManualAttendanceForm, NotifyLowAttendanceButton, QrCheckInForm, QrIssueForm } from "@/modules/attendance/ui/AttendanceForms";
import { getEventBySlug } from "@/modules/events/service";
import { can, hasRole } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yoklama — BAUNTEK Game Jam" };

const ST_SHORT: Record<string, string> = { present: "Var", late: "Geç", excused: "Mzr", absent: "Yok" };
const ST_LABEL: Record<string, string> = { present: "Katıldı", late: "Geç", excused: "Mazeretli", absent: "Katılmadı" };

export default async function EventAttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; yalnızca organizatör, eğitmen/yardımcı ve katılımcı erişir.
  const { actor } = await requireCan("attendance.access", { eventId: event.id });
  const canManage = can(actor, "attendance.manage", { eventId: event.id });
  const canCheckIn = can(actor, "attendance.checkin", { eventId: event.id }) && (!canManage || hasRole(actor, event.id, "participant"));

  const [sessions, report, matrix, mine] = await Promise.all([
    canManage ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    canManage ? getAttendanceReport(actor, event.id) : Promise.resolve(null),
    canManage ? getAttendanceMatrixAndHistory(actor, event.id) : Promise.resolve(null),
    canCheckIn ? getMyAttendanceSummary(actor, event.id) : Promise.resolve(null),
  ]);

  const atRiskCount = report ? report.rows.filter((r) => r.belowThreshold).length : 0;

  const tab = pickTab(sp.sekme, ["qr", "devam", "gecmis"]);
  const base = `/panel/etkinlik/${slug}/yoklama`, people = paged(report?.rows ?? [], sp, base), history = paged(matrix?.history ?? [], sp, base);

  return (
    <>
      <PageHeader
        title="Yoklama"
        description={canManage ? "Süreli QR kodla yoklama al, devam durumunu izle." : "QR kodu okutarak yoklamanı ver."}
        actions={canManage && report && (
          <Modal trigger={<><PenLine aria-hidden />Elle yoklama</>} title="Elle yoklama" description="QR kullanamayan katılımcı için. Değişiklik geçmişe yazılır.">
            <ManualAttendanceForm eventId={event.id} sessions={sessions} participants={report.rows} />
          </Modal>
        )}
      />

      {canCheckIn && event.status !== "archived" && <Card title="Yoklama ver"><QrCheckInForm eventId={event.id} initialToken={sp.qr} /></Card>}
      {canCheckIn && mine && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Devam oranım" value={mine.rate !== null ? `%${mine.rate}` : "—"} tone={mine.belowThreshold ? "danger" : undefined} />
            <Stat label="Katıldığım oturum" value={`${mine.attended}/${mine.totalSessions}`} />
            <Stat label="Sertifika eşiği" value={`%${mine.minRate}`} />
          </div>
          {mine.belowThreshold && <p className="notice notice-danger">Devam oranın sertifika eşiğinin altında. Kalan oturumlara katılman gerekiyor.</p>}
        </>
      )}

      {canManage && report && matrix && (
        <>
          <Tabs label="Yoklama bölümleri" base={base} active={tab} items={[{ key: "qr", label: "QR ile yoklama" }, { key: "devam", label: "Devam tablosu", count: report.rows.length }, { key: "gecmis", label: "Değişiklik geçmişi" }]} />

          {tab === "qr" && (
            <Card title="QR ile yoklama" description="Kod kısa sürelidir. Ekrana yansıt, katılımcılar telefonuyla okutsun.">
              <QrIssueForm eventId={event.id} eventSlug={event.slug} appUrl={env().APP_URL} sessions={sessions} />
            </Card>
          )}

          {tab === "devam" && (
            <Card title="Devam tablosu" description={`${report.totalSessions} oturum, sertifika eşiği %${report.minRate}`} flush actions={<NotifyLowAttendanceButton eventId={event.id} atRiskCount={atRiskCount} />}>
              {report.rows.length === 0 ? <Empty title="Henüz katılımcı yok" icon={<UsersRound aria-hidden />}>Daveti kabul eden adaylar burada listelenir.</Empty> : (
                <>
                  <Table caption="Katılımcıların oturumlara göre devam durumu">
                    <thead>
                      <tr>
                        <th scope="col">Katılımcı</th>
                        {sessions.map((s, idx) => <th key={s.id} scope="col" className="text-center" title={s.title}><abbr title={s.title} className="no-underline">{idx + 1}</abbr></th>)}
                        <th scope="col" className="num">Katılım</th><th scope="col" className="num">Oran</th>
                      </tr>
                    </thead>
                    <tbody>
                      {people.rows.map((r) => (
                        <tr key={r.userId}>
                          <td className="font-medium">{r.fullName}</td>
                          {sessions.map((s) => {
                            const st = matrix.statusMap[`${r.userId}:${s.id}`];
                            return (
                              <td key={s.id} className={`text-center text-[0.9375rem] ${st === "present" ? "text-ok" : st === "absent" ? "text-danger" : "text-muted"}`} title={`${s.title}: ${st ? ST_LABEL[st] : "Kayıt yok"}`}>
                                {st ? ST_SHORT[st] ?? st : "—"}
                              </td>
                            );
                          })}
                          <td className="num">{r.attended}/{r.totalSessions}</td>
                          <td className={`num font-medium ${r.belowThreshold ? "text-danger" : ""}`}>{report.totalSessions > 0 ? `%${r.rate}` : "—"}{r.belowThreshold && <span className="sr-only"> (eşik altı)</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {people.pager}
                  {sessions.length > 0 && (
                    <ol className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line py-3 hint">
                      {sessions.map((s, idx) => <li key={s.id}>{idx + 1}: {s.title}</li>)}
                    </ol>
                  )}
                </>
              )}
            </Card>
          )}

          {tab === "gecmis" && (
            <Card title="Değişiklik geçmişi" flush>
              {matrix.history.length === 0 ? <Empty title="Henüz kayıt yok" icon={<History aria-hidden />}>Alınan ve elle değiştirilen her yoklama burada kalır.</Empty> : (
                <Table caption="Yoklama değişiklikleri">
                  <thead><tr><th scope="col">Zaman</th><th scope="col">Katılımcı</th><th scope="col">Oturum</th><th scope="col">Değişiklik</th><th scope="col">Yapan</th></tr></thead>
                  <tbody>
                    {history.rows.map((h) => (
                      <tr key={h.id}>
                        <td className="whitespace-nowrap text-muted">{formatDateTR(h.changedAt, dateTime)}</td>
                        <td className="font-medium">{h.participantName}</td>
                        <td>{h.sessionTitle}</td>
                        <td>{h.previousStatus && <>{ST_LABEL[h.previousStatus] ?? h.previousStatus}<ArrowRight role="img" aria-label="yeni durum:" className="mx-1 inline size-4 text-muted" /></>}{ST_LABEL[h.newStatus] ?? h.newStatus}{h.reason && <div className="hint">{h.reason}</div>}</td>
                        <td>{h.changedByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              {history.pager}
            </Card>
          )}
        </>
      )}
    </>
  );
}
