import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMediaGallery } from "@/modules/media/service";
import { AddMediaForm, CreateAlbumForm, MediaItemActions } from "@/modules/media/ui/MediaForms";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Medya galerisi — BAUNTEK Game Jam" };

const REPORT_REASON_LABEL: Record<string, string> = {
  inappropriate: "Uygunsuz içerik",
  copyright: "Telif hakkı",
  privacy: "Gizlilik ihlali",
  other: "Diğer",
};

export default async function EventMediaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri medya galerisine giremez (404).
  const { user, actor } = await requireCan("media.access", { eventId: event.id });
  const canModerate = can(actor, "media.moderate", { eventId: event.id });

  const [gallery, unreadCount] = await Promise.all([
    listEventMediaGallery(actor, event.id),
    countUnreadNotifications(actor),
  ]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="medya" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{canModerate ? "Medya galerisi ve moderasyon" : "Etkinlik medya galerisi"}</h1>

      <section className="px-card p-6 space-y-5">
        <div>
          <h2 className="mb-3 text-xl font-bold">Yeni albüm</h2>
          <CreateAlbumForm eventId={event.id} canPublic={canModerate} />
        </div>
        <div className="border-t border-[var(--border)] pt-5">
          <h2 className="mb-3 text-xl font-bold">Fotoğraf paylaş</h2>
          <AddMediaForm eventId={event.id} albums={gallery.albums} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Paylaşımlar ({gallery.items.length})</h2>
        {gallery.items.length === 0 ? (
          <p className="px-card p-6 text-sm text-muted">Henüz paylaşılmış fotoğraf yok.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {gallery.items.map((item) => (
              <article key={item.id} className="px-card p-4 space-y-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted">
                  <span>
                    <strong>{item.authorName}</strong> · {item.albumTitle} ({item.albumVisibility === "public" ? "Herkese açık" : "Üyeler"})
                  </span>
                  <span className="font-mono">
                    {formatDateTR(item.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                {canModerate && (item.status !== "visible" || item.reportCount > 0) && (
                  <div className="border border-red-700 bg-surface-2 p-2.5 text-xs space-y-1">
                    <div className="font-mono font-bold text-red-700">
                      Durum: {item.status} {item.reportCount > 0 ? `· ${item.reportCount} bildirim` : ""}
                    </div>
                    {item.reports.length > 0 && (
                      <ul className="space-y-0.5 text-muted">
                        {item.reports.map((rep) => (
                          <li key={rep.id}>
                            <strong>{REPORT_REASON_LABEL[rep.reason] ?? rep.reason}</strong> — {rep.reporterName}
                            {rep.note ? `: “${rep.note}”` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.caption ?? "Etkinlik fotoğrafı"}
                  className="h-52 w-full border-2 border-[var(--border)] object-cover bg-surface-2"
                />
                {item.caption && <p>{item.caption}</p>}

                {item.comments.length > 0 && (
                  <ul className="space-y-1 border-t border-[var(--border)] pt-2 text-xs">
                    {item.comments.map((c) => (
                      <li key={c.id}><strong>{c.authorName}:</strong> {c.body}</li>
                    ))}
                  </ul>
                )}

                <MediaItemActions
                  eventId={event.id}
                  mediaId={item.id}
                  likeCount={item.likeCount}
                  likedByMe={item.likedByMe}
                  status={item.status}
                  canModerate={canModerate}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </EventShell>
  );
}
