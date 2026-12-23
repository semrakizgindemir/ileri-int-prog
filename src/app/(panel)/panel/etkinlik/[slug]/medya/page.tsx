import { FolderPlus, ImagePlus, Images } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, dateTime, type Tone } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMediaGallery } from "@/modules/media/service";
import { AddMediaForm, CreateAlbumForm, MediaItemActions } from "@/modules/media/ui/MediaForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Medya galerisi — BAUNTEK Game Jam" };

const REPORT_REASON_LABEL: Record<string, string> = {
  inappropriate: "Uygunsuz içerik",
  copyright: "Telif hakkı",
  privacy: "Gizlilik ihlali",
  other: "Diğer",
};

const MEDIA_STATUS: Record<string, { label: string; tone: Tone }> = {
  visible: { label: "Görünür", tone: "ok" }, hidden: { label: "Gizli", tone: "neutral" }, removed: { label: "Kaldırıldı", tone: "danger" },
};

export default async function EventMediaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri medya galerisine giremez (404).
  const { actor } = await requireCan("media.access", { eventId: event.id });
  const canModerate = can(actor, "media.moderate", { eventId: event.id });

  const gallery = await listEventMediaGallery(actor, event.id);

  return (
    <>
      <PageHeader
        title="Medya galerisi"
        description={canModerate ? "Paylaşımları izle, bildirilenleri gizle veya kaldır." : "Etkinlikten fotoğraflar. Beğen, yorum yap, kendi fotoğraflarını paylaş."}
        actions={
          <>
            <Modal size="sm" trigger={<><FolderPlus aria-hidden />Albüm</>} title="Yeni albüm"><CreateAlbumForm eventId={event.id} canPublic={canModerate} /></Modal>
            <Modal className="btn btn-primary" trigger={<><ImagePlus aria-hidden />Fotoğraf paylaş</>} title="Fotoğraf paylaş"><AddMediaForm eventId={event.id} eventSlug={event.slug} albums={gallery.albums} /></Modal>
          </>
        }
      />
      {gallery.items.length === 0 ? <Card><Empty title="Henüz fotoğraf yok" icon={<Images aria-hidden />}>{gallery.albums.length === 0 ? "Önce bir albüm oluştur, sonra fotoğraf paylaş." : "İlk fotoğrafı sen paylaş."}</Empty></Card> : (
        <div className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {gallery.items.map((item) => (
            <article key={item.id} className="card overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageUrl} alt={item.caption ?? "Etkinlik fotoğrafı"} className="aspect-video w-full bg-surface-2 object-cover" />
              <div className="space-y-3 p-4">
                <div>
                  {item.caption && <p className="font-medium">{item.caption}</p>}
                  <p className="hint">{item.authorName} · {item.albumTitle}{item.albumVisibility === "public" ? " (herkese açık)" : ""} · {formatDateTR(item.createdAt, dateTime)}</p>
                </div>
                {canModerate && (item.status !== "visible" || item.reportCount > 0) && (
                  <div className="notice notice-warn">
                    <div>
                      <p className="flex flex-wrap items-center gap-2"><Badge tone={MEDIA_STATUS[item.status]?.tone}>{MEDIA_STATUS[item.status]?.label ?? item.status}</Badge>{item.reportCount > 0 && `${item.reportCount} bildirim`}</p>
                      {item.reports.length > 0 && (
                        <ul className="mt-1.5 text-[0.8125rem]">
                          {item.reports.map((rep) => <li key={rep.id}>{REPORT_REASON_LABEL[rep.reason] ?? rep.reason}, {rep.reporterName}{rep.note ? `: ${rep.note}` : ""}</li>)}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
                {item.comments.length > 0 && (
                  <ul className="space-y-1 text-[0.8125rem]">
                    {item.comments.map((c) => <li key={c.id}><span className="font-medium">{c.authorName}</span> <span className="text-muted">{c.body}</span></li>)}
                  </ul>
                )}
                <MediaItemActions eventId={event.id} mediaId={item.id} likeCount={item.likeCount} likedByMe={item.likedByMe} status={item.status} canModerate={canModerate} />
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
