import { Archive } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import AppShell from "@/components/panel/AppShell";
import { eventNav } from "@/components/panel/eventNav";
import { EVENT_STATUS, ROLE_LABELS } from "@/components/panel/labels";
import { Badge } from "@/components/panel/ui";
import { env } from "@/lib/env";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

/**
 * Etkinlik çalışma alanının kalıcı iskeleti (sayfa değişince menü yeniden kurulmaz).
 * Buradaki denetim yalnızca iskeleti gizler; her sayfa ve action yetkiyi KENDİSİ denetler.
 */
export default async function EventLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("event.panel.access", { eventId: event.id });
  const unreadCount = await countUnreadNotifications(actor);
  const status = EVENT_STATUS[event.status];
  const roles = actor.memberships.filter((m) => m.eventId === event.id).map((m) => ROLE_LABELS[m.role]);
  const base = `/panel/etkinlik/${event.slug}`;

  return (
    <AppShell
      navLabel="Etkinlik menüsü"
      items={eventNav(actor, event)}
      event={{
        name: event.name,
        year: event.year,
        base,
        status: <Badge tone={status?.tone}>{status?.label ?? event.status}</Badge>,
        siteHref: event.status === "draft" ? undefined : event.status === "archived" ? `/arsiv/${event.slug}` : `/etkinlik/${event.slug}`,
      }}
      userName={user.fullName}
      roleLabel={actor.isSystemAdmin ? "Sistem yöneticisi" : roles.join(", ")}
      unreadCount={unreadCount}
      demo={env().DEMO_LOGIN}
      applicantsHref={can(actor, "application.review", { eventId: event.id }) ? `${base}/basvurular` : undefined}
    >
      {event.status === "archived" ? (
        <div data-archived className="space-y-6">
          <p role="status" className="notice"><Archive aria-hidden /><span>Bu etkinlik arşivde, yalnızca okunur. Ödeme kapatma, belge iptali ve fotoğraf denetimi açık kalır.</span></p>
          {children}
        </div>
      ) : children}
    </AppShell>
  );
}
