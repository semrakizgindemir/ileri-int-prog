import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import AppShell from "@/components/panel/AppShell";
import { eventNav } from "@/components/panel/eventNav";
import { EVENT_STATUS, ROLE_LABELS } from "@/components/panel/labels";
import { Badge } from "@/components/panel/ui";
import { PHASES } from "@/modules/events/progress";
import { getEventBySlug, getEventProgress } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { areResultsAnnounced } from "@/modules/judging/service";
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
  const progress = await getEventProgress(event, await areResultsAnnounced(event.id));
  const status = EVENT_STATUS[event.status];
  const roles = actor.memberships.filter((m) => m.eventId === event.id).map((m) => ROLE_LABELS[m.role]);
  const base = `/panel/etkinlik/${event.slug}`;

  return (
    <AppShell
      navLabel="Etkinlik menüsü"
      groups={eventNav(actor, event)}
      stages={{ id: event.id, titles: PHASES, phase: progress.phase }}
      event={{
        status: <Badge tone={status?.tone}>{status?.label ?? event.status}</Badge>,
        siteHref: event.status === "draft" ? undefined : event.status === "archived" ? `/arsiv/${event.slug}` : `/etkinlik/${event.slug}`,
      }}
      crumbs={[{ href: "/panel", label: "Panel" }, { href: base, label: `${event.name} ${event.year}` }]}
      userName={user.fullName}
      roleLabel={actor.isSystemAdmin ? "Sistem yöneticisi" : roles.join(", ")}
      unreadCount={unreadCount}
      applicantsHref={can(actor, "application.review", { eventId: event.id }) ? `${base}/basvurular` : undefined}
    >
      {children}
    </AppShell>
  );
}
