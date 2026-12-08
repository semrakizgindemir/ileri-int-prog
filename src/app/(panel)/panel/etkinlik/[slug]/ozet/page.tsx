import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { getEventReport } from "@/modules/reports/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Etkinlik özeti ve raporlar — BAUNTEK Game Jam" };

export default async function EventReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("report.read", { eventId: event.id });
  const [r, unreadCount] = await Promise.all([getEventReport(actor, event.id), countUnreadNotifications(actor)]);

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

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="ozet" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">Özet ve raporlar</h1>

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

        <table className="w-full text-left text-sm">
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
        </table>
      </section>

      <section className="px-card p-6 text-sm space-y-2">
        <h2 className="text-xl font-bold">Kategori ve e-posta özeti</h2>
        <p className="font-mono">Programcı: {r.byCategory.programmer} · Tasarımcı: {r.byCategory.designer}</p>
        <p className="font-mono">Outbox — Gönderilen: {r.outbox.sent} · Bekleyen: {r.outbox.pending} · Hatalı: {r.outbox.failed}</p>
      </section>
    </EventShell>
  );
}
