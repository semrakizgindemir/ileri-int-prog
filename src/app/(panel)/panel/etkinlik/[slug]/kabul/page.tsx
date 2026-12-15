import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { getAdmissionOverview } from "@/modules/admissions/service";
import { OrganizerAdmissionActions } from "@/modules/admissions/ui/AdmissionControls";
import { CATEGORY_LABELS } from "@/modules/applications/labels";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kabul ve katılım onayı — BAUNTEK Game Jam" };

const OFFER_LABELS: Record<string, string> = {
  pending: "Onay bekliyor",
  confirmed: "Onaylandı",
  declined: "Reddedildi",
  expired: "Süresi doldu",
  revoked: "İptal",
};

export default async function EventAdmissionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("application.review", { eventId: event.id });
  const [data, unreadCount] = await Promise.all([getAdmissionOverview(actor, event.id), countUnreadNotifications(actor)]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="kabul" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">Kabul ve katılım onayı</h1>

      <section className="grid gap-4 sm:grid-cols-2">
        {(["programmer", "designer"] as const).map((cat) => {
          const s = data.summary[cat];
          return (
            <div key={cat} className="px-card p-4 text-sm">
              <h2 className="font-bold">{CATEGORY_LABELS[cat]}</h2>
              <p className="mt-1 font-mono">
                Onaylı: <strong>{s.confirmed}</strong> · Bekleyen: <strong>{s.pending}</strong> / Kontenjan: <strong>{s.quota}</strong>
              </p>
            </div>
          );
        })}
      </section>

      <section className="px-card p-6">
        <OrganizerAdmissionActions eventId={event.id} uninvitedAcceptedCount={data.uninvitedAcceptedCount} />
        <p className="mt-2 text-xs text-muted">Sırada bekleyen davetsiz yedek aday: {data.uninvitedWaitlistCount}</p>
      </section>

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Davetler ({data.offers.length})</h2>
        {data.offers.length === 0 ? (
          <p className="text-sm text-muted">Henüz davet oluşturulmamış.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-2 pr-3">Aday</th>
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3">Durum</th>
                  <th className="py-2">Son onay</th>
                </tr>
              </thead>
              <tbody>
                {data.offers.map(({ offer, fullName, studentNo, email }) => (
                  <tr key={offer.id} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-3">
                      <div className="font-bold">{fullName}</div>
                      <div className="font-mono text-xs text-muted">{studentNo} · {email}</div>
                    </td>
                    <td className="py-2 pr-3">{CATEGORY_LABELS[offer.category as keyof typeof CATEGORY_LABELS] ?? offer.category}</td>
                    <td className="py-2 pr-3 font-bold">{OFFER_LABELS[offer.status] ?? offer.status}</td>
                    <td className="py-2 font-mono text-xs">
                      {formatDateTR(offer.expiresAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </td>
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
