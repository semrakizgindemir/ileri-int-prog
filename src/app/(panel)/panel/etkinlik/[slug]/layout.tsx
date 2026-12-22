import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import AppShell from "@/components/panel/AppShell";
import { eventNav } from "@/components/panel/eventNav";
import { EVENT_STATUS, ROLE_LABELS } from "@/components/panel/labels";
import { Badge } from "@/components/panel/ui";
import { getEventBySlug } from "@/modules/events/service";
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
      groups={eventNav(actor, event)}
      crumbs={[{ href: "/panel", label: "Panel" }, { href: base, label: `${event.name} ${event.year}` }]}
      userName={user.fullName}
      roleLabel={actor.isSystemAdmin ? "Sistem yöneticisi" : roles.join(", ")}
      unreadCount={unreadCount}
      head={
        <div className="mb-4 rounded-lg border border-line bg-surface p-3">
          <Link href="/panel" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg"><ArrowLeft aria-hidden className="size-3.5" />Tüm etkinlikler</Link>
          <div className="mt-1.5 font-semibold leading-snug">{event.name} <span className="font-normal text-muted">{event.year}</span></div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge tone={status?.tone}>{status?.label ?? event.status}</Badge>
            {event.status !== "draft" && (
              <Link href={event.status === "archived" ? `/arsiv/${event.slug}` : `/etkinlik/${event.slug}`} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
                Siteyi gör<ExternalLink aria-hidden className="size-3" />
              </Link>
            )}
          </div>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
