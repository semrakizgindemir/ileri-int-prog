import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell, ROLE_LABELS } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import type { Role } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications, listEventAnnouncements } from "@/modules/notifications/announcements";
import { CreateAnnouncementForm } from "@/modules/notifications/ui/NotificationForms";
import { DispatchDueAnnouncementsButton } from "@/modules/notifications/ui/OutboxControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Duyurular — BAUNTEK Game Jam" };

export default async function EventAnnouncementsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("announcement.manage", { eventId: event.id });
  const [list, unreadCount] = await Promise.all([listEventAnnouncements(actor, event.id), countUnreadNotifications(actor)]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="duyurular" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-pixel text-3xl font-bold">Duyurular ({list.length})</h1>
        <DispatchDueAnnouncementsButton eventId={event.id} />
      </div>

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Yeni duyuru oluştur</h2>
        <CreateAnnouncementForm eventId={event.id} />
      </section>

      <section className="px-card p-6 space-y-4 text-sm">
        <h2 className="text-xl font-bold">Duyuru geçmişi</h2>
        {list.length === 0 ? (
          <p className="text-muted">Henüz duyuru oluşturulmamış.</p>
        ) : (
          <ul className="space-y-3">
            {list.map((a) => (
              <li key={a.id} className="border-2 border-[var(--border)] p-4 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="text-base">{a.title}</strong>
                  <span className="font-mono text-xs text-muted">
                    {a.status === "sent" ? "Gönderildi ✓" : "Planlandı"} ·{" "}
                    {formatDateTR(a.publishAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p className="whitespace-pre-line">{a.body}</p>
                <div className="font-mono text-xs text-muted">
                  Hedef:{" "}
                  {a.audienceRoles.length === 0
                    ? "Tüm etkinlik üyeleri"
                    : a.audienceRoles.map((r) => ROLE_LABELS[r as Role] ?? r).join(", ")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </EventShell>
  );
}
