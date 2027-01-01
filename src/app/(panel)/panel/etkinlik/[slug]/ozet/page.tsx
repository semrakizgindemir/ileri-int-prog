import { Download, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarRow, Card, Empty, PageHeader, Table, dateTime } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { AUDIT_ACTION_LABELS } from "@/modules/audit/labels";
import { listAuditLogs } from "@/modules/audit/service";
import { getEventBySlug, listEventsForAdmin } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { compareEventReports, getEventReport } from "@/modules/reports/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Etkinlik özeti ve raporlar — BAUNTEK Game Jam" };

export default async function EventReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("report.read", { eventId: event.id });

  const comparableIds = actor.isSystemAdmin
    ? [event.id, ...(await listEventsForAdmin(actor)).map((e) => e.id)]
    : [event.id, ...actor.memberships.filter((m) => m.role === "organizer").map((m) => m.eventId)];
  const uniqueComparableIds = [...new Set(comparableIds)];

  const [r, compared, recentAudits] = await Promise.all([
    getEventReport(actor, event.id),
    uniqueComparableIds.length > 1 ? compareEventReports(actor, uniqueComparableIds) : Promise.resolve([]),
    listAuditLogs(actor, { eventId: event.id, limit: 15 }),
  ]);

  const funnelSteps = [
    ["Başvuru", r.funnel.applications],
    ["Doğrulanmış öğrenci", r.funnel.verifiedStudents],
    ["Kabul", r.funnel.accepted],
    ["Katılımcı", r.funnel.confirmedParticipants],
    ["Takım", r.funnel.teams],
    ["Kesinleşen oyun", r.funnel.submittedGames],
    ["Yayındaki oyun", r.funnel.publishedGames],
    ["Sertifika", r.funnel.validCertificates],
  ] as const;
  const maxVal = Math.max(1, ...funnelSteps.map(([, v]) => v));
  const maxFaculty = Math.max(1, ...r.byFaculty.map((f) => f.count));
  const sortedFaculties = [...r.byFaculty].sort((a, b) => b.count - a.count);

  return (
    <>
      <PageHeader
        title="Raporlar"
        description="Başvurudan sertifikaya kadar etkinliğin sayıları."
        actions={<><a href={`/api/events/${event.slug}/reports/export`} className="btn"><Download aria-hidden />Özet CSV indir</a><a href={`/api/events/${event.slug}/reports/export?format=pdf`} className="btn"><Download aria-hidden />PDF indir</a></>}
      />

      <div className="grid items-start gap-x-12 gap-y-9 lg:grid-cols-2">
        <Card title="Süreç adımları" description="Her adıma ulaşan kayıt sayısı">
          <div className="space-y-3">
            {funnelSteps.map(([label, val]) => <BarRow key={label} label={label} value={val} max={maxVal} />)}
          </div>
        </Card>
        <div className="space-y-9">
          <Card title="Fakülte dağılımı">
            {sortedFaculties.length === 0 ? <p className="text-muted">Bu etkinlik için henüz başvuru yok.</p> : (
              <div className="space-y-3">
                {sortedFaculties.map((f) => <BarRow key={f.facultyName} label={f.facultyName} value={f.count} max={maxFaculty} />)}
              </div>
            )}
          </Card>
          <Card title="Başvuru kategorisi">
            <div className="space-y-3">
              <BarRow label="Programcı" value={r.byCategory.programmer} max={Math.max(1, r.byCategory.programmer, r.byCategory.designer)} />
              <BarRow label="Tasarımcı" value={r.byCategory.designer} max={Math.max(1, r.byCategory.programmer, r.byCategory.designer)} />
            </div>
          </Card>
          <Card title="E-posta gönderimi" actions={actor.isSystemAdmin && <Link href="/panel/yonetim/eposta" className="link hit">Kuyruğu aç</Link>}>
            <p className="tabular-nums">
              {r.outbox.sent} gönderildi, {r.outbox.pending} bekliyor, <span className={r.outbox.failed > 0 ? "font-medium text-danger" : ""}>{r.outbox.failed} hatalı</span>
            </p>
          </Card>
        </div>
      </div>

      {compared.length > 1 && (
        <Card title="Yıllar arası karşılaştırma" flush>
          <Table caption="Etkinliklerin yıllara göre sayıları">
            <thead>
              <tr>
                <th scope="col">Etkinlik</th><th scope="col">Yıl</th>
                {["Başvuru", "Doğrulanan", "Katılımcı", "Takım", "Oyun", "Yayında", "Sertifika"].map((h) => <th key={h} scope="col" className="num">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {compared.map((c) => (
                <tr key={c.eventId} className={c.eventId === event.id ? "bg-surface-2/50" : ""}>
                  <td className="font-medium">{c.eventName}{c.eventId === event.id && <span className="badge plain ml-2">Bu etkinlik</span>}</td>
                  <td>{c.year}</td>
                  {[c.funnel.applications, c.funnel.verifiedStudents, c.funnel.confirmedParticipants, c.funnel.teams, c.funnel.submittedGames, c.funnel.publishedGames, c.funnel.validCertificates].map((v, i) => <td key={i} className="num">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Card title="Son işlemler" flush actions={actor.isSystemAdmin && <Link href={`/panel/yonetim/denetim?eventId=${event.id}`} className="link hit">Tüm denetim günlüğü</Link>}>
        {recentAudits.length === 0 ? <Empty title="Henüz işlem kaydı yok" icon={<History aria-hidden />}>Başvuru kararı, yoklama ve yayın gibi işlemler burada kalır.</Empty> : (
          <Table caption="Etkinlikteki son işlemler">
            <thead><tr><th scope="col">Zaman</th><th scope="col">Kullanıcı</th><th scope="col">İşlem</th></tr></thead>
            <tbody>
              {recentAudits.map((row) => (
                <tr key={row.log.id}>
                  <td className="whitespace-nowrap text-muted">{formatDateTR(row.log.at, dateTime)}</td>
                  <td>{row.actorName ?? "Sistem"}</td>
                  <td className="font-medium">{AUDIT_ACTION_LABELS[row.log.action] ?? row.log.action}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
