import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { listAuditLogs } from "@/modules/audit/service";
import { getEventBySlug, listEventsForAdmin } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { compareEventReports, getEventReport } from "@/modules/reports/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Etkinlik özeti ve raporlar — BAUNTEK Game Jam" };

export default async function EventReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("report.read", { eventId: event.id });

  const comparableIds = actor.isSystemAdmin
    ? [event.id, ...(await listEventsForAdmin(actor)).map((e) => e.id)]
    : [event.id, ...actor.memberships.filter((m) => m.role === "organizer").map((m) => m.eventId)];
  const uniqueComparableIds = [...new Set(comparableIds)];

  const [r, compared, recentAudits, unreadCount] = await Promise.all([
    getEventReport(actor, event.id),
    uniqueComparableIds.length > 1 ? compareEventReports(actor, uniqueComparableIds) : Promise.resolve([]),
    listAuditLogs(actor, { eventId: event.id, limit: 15 }),
    countUnreadNotifications(actor),
  ]);

  const funnelSteps = [
    ["Başvuru", r.funnel.applications],
    ["Doğrulanan", r.funnel.verifiedStudents],
    ["Kabul", r.funnel.accepted],
    ["Katılımcı", r.funnel.confirmedParticipants],
    ["Takım", r.funnel.teams],
    ["Oyun", r.funnel.submittedGames],
    ["Yayın", r.funnel.publishedGames],
    ["Sertifika", r.funnel.validCertificates],
  ] as const;
  const maxVal = Math.max(1, ...funnelSteps.map(([, v]) => v));
  const sortedFaculties = [...r.byFaculty].sort((a, b) => b.count - a.count);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="ozet" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-pixel text-3xl font-bold">Özet ve raporlar</h1>
        <a
          href={`/api/events/${event.slug}/reports/export`}
          className="px-btn bg-surface px-4 py-2 text-xs font-bold"
        >
          Özet CSV indir ↓
        </a>
      </div>

      <section className="px-card p-6 space-y-4">
        <h2 className="text-xl font-bold">Etkinlik hunisi</h2>
        <svg role="img" aria-label="Etkinlik huni grafiği" viewBox="0 0 640 200" className="w-full max-w-2xl">
          {funnelSteps.map(([label, val], idx) => {
            const x = idx * 78 + 12;
            const h = Math.round((val / maxVal) * 140);
            return (
              <g key={label}>
                <rect x={x} y={160 - h} width={52} height={Math.max(4, h)} fill="currentColor" opacity={0.85} />
                <text x={x + 26} y={154 - h} textAnchor="middle" fontSize="12" fill="currentColor">{val}</text>
                <text x={x + 26} y={180} textAnchor="middle" fontSize="10" fill="currentColor">{label}</text>
              </g>
            );
          })}
        </svg>

        <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b-2 border-[var(--border)]">
              <th className="py-1.5">Aşama</th>
              <th className="py-1.5">Sayı</th>
            </tr>
          </thead>
          <tbody>
            {funnelSteps.map(([label, val]) => (
              <tr key={label} className="border-b border-[var(--border)]">
                <td className="py-1.5">{label}</td>
                <td className="py-1.5 font-mono font-bold">{val}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="px-card p-6 text-sm space-y-2">
          <h2 className="text-xl font-bold">Kategori ve e-posta özeti</h2>
          <p className="font-mono">Programcı: {r.byCategory.programmer} · Tasarımcı: {r.byCategory.designer}</p>
          <p className="font-mono">Outbox — Gönderilen: {r.outbox.sent} · Bekleyen: {r.outbox.pending} · Hatalı: {r.outbox.failed}</p>
          {actor.isSystemAdmin && (
            <p className="pt-1">
              <Link href="/panel/yonetim/eposta" className="text-xs font-bold underline underline-offset-4">
                E-posta kuyruğu monitörünü aç →
              </Link>
            </p>
          )}
        </section>

        <section className="px-card p-6 text-sm space-y-3">
          <h2 className="text-xl font-bold">Fakülte dağılımı</h2>
          {sortedFaculties.length === 0 ? (
            <p className="text-muted">Bu etkinlik için henüz başvuru kaydı yok.</p>
          ) : (
            <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-1.5 pr-3">Fakülte</th>
                  <th className="py-1.5 text-right">Başvuru</th>
                </tr>
              </thead>
              <tbody>
                {sortedFaculties.map((f) => (
                  <tr key={f.facultyName} className="border-b border-[var(--border)]">
                    <td className="py-1.5 pr-3">{f.facultyName}</td>
                    <td className="py-1.5 text-right font-mono font-bold">{f.count}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      </div>

      {compared.length > 1 && (
        <section className="px-card p-6 text-sm space-y-3 overflow-x-auto">
          <h2 className="text-xl font-bold">Yıllar arası karşılaştırma</h2>
          <div className="relative overflow-x-auto"><table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--border)]">
                <th className="py-2 pr-3">Etkinlik</th>
                <th className="py-2 pr-2">Yıl</th>
                <th className="py-2 pr-2">Başvuru</th>
                <th className="py-2 pr-2">Doğrulanan</th>
                <th className="py-2 pr-2">Katılımcı</th>
                <th className="py-2 pr-2">Takım</th>
                <th className="py-2 pr-2">Oyun</th>
                <th className="py-2 pr-2">Yayında</th>
                <th className="py-2">Sertifika</th>
              </tr>
            </thead>
            <tbody>
              {compared.map((c) => (
                <tr
                  key={c.eventId}
                  className={`border-b border-[var(--border)] ${c.eventId === event.id ? "bg-surface-2 font-bold" : ""}`}
                >
                  <td className="py-2 pr-3">{c.eventName} {c.eventId === event.id ? "(bu etkinlik)" : ""}</td>
                  <td className="py-2 pr-2 font-mono">{c.year}</td>
                  <td className="py-2 pr-2 font-mono">{c.funnel.applications}</td>
                  <td className="py-2 pr-2 font-mono">{c.funnel.verifiedStudents}</td>
                  <td className="py-2 pr-2 font-mono">{c.funnel.confirmedParticipants}</td>
                  <td className="py-2 pr-2 font-mono">{c.funnel.teams}</td>
                  <td className="py-2 pr-2 font-mono">{c.funnel.submittedGames}</td>
                  <td className="py-2 pr-2 font-mono">{c.funnel.publishedGames}</td>
                  <td className="py-2 font-mono">{c.funnel.validCertificates}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}

      <section className="px-card p-6 text-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Son etkinlik denetim kayıtları</h2>
          {actor.isSystemAdmin && (
            <Link href={`/panel/yonetim/denetim?eventId=${event.id}`} className="text-xs font-bold underline underline-offset-4">
              Tüm denetim günlüğü →
            </Link>
          )}
        </div>
        {recentAudits.length === 0 ? (
          <p className="text-muted">Bu etkinlik için kayıtlı denetim hareketi henüz yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="relative overflow-x-auto"><table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-1.5 pr-3">Zaman</th>
                  <th className="py-1.5 pr-3">Kullanıcı</th>
                  <th className="py-1.5 pr-3">İşlem</th>
                  <th className="py-1.5">Kaynak</th>
                </tr>
              </thead>
              <tbody>
                {recentAudits.map((row) => (
                  <tr key={row.log.id} className="border-b border-[var(--border)]">
                    <td className="py-1.5 pr-3 font-mono whitespace-nowrap">
                      {formatDateTR(row.log.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-1.5 pr-3">{row.actorName ?? "Sistem"}</td>
                    <td className="py-1.5 pr-3 font-mono font-bold">{row.log.action}</td>
                    <td className="py-1.5 font-mono text-muted">{row.log.resourceType}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )}
      </section>
    </EventShell>
  );
}
