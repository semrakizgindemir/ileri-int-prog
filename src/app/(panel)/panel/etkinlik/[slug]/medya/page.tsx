import { ExternalLink, FolderPlus, ImagePlus, Images, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, dateTime, type Tone, paged } from "@/components/panel/ui";
import ActionForm from "@/components/ui/ActionForm";
import LongText from "@/components/ui/LongText";
import Modal from "@/components/ui/Modal";
import FilterForm from "@/components/ui/FilterForm";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMediaGallery, listTagOptions } from "@/modules/media/service";
import { untagMediaAction } from "@/modules/media/actions";
import { AddMediaForm, CreateAlbumForm, MediaItemActions, TagForm } from "@/modules/media/ui/MediaForms";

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

export default async function EventMediaPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri medya galerisine giremez (404).
  const { actor } = await requireCan("media.access", { eventId: event.id });
  const canModerate = can(actor, "media.moderate", { eventId: event.id });

  const [gallery, tagOptions] = await Promise.all([listEventMediaGallery(actor, event.id, { album: sp.album, tag: sp.etiket, day: sp.gun }), listTagOptions(actor, event.id)]);
  const tagChoices = [
    ...tagOptions.people.map((p) => [`user:${p.id}`, p.name] as const),
    ...tagOptions.teams.map((t) => [`team:${t.id}`, `Takım: ${t.name}`] as const),
  ];
  const { rows, pager } = paged(gallery.items, sp, `/panel/etkinlik/${slug}/medya`, 12);
  const filtered = !!(sp.album || sp.etiket || sp.gun);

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
      {(filtered || gallery.items.length > 0) && (
        <FilterForm className="flex flex-wrap items-end gap-3" aria-label="Galeriyi filtrele">
          <div><label htmlFor="f-album" className="label-text">Albüm</label>
            <select id="f-album" name="album" defaultValue={sp.album ?? ""} className="input"><option value="">Tümü</option>{gallery.albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></div>
          <div><label htmlFor="f-tag" className="label-text">Etiket</label>
            <select id="f-tag" name="etiket" defaultValue={sp.etiket ?? ""} className="input"><option value="">Tümü</option>{[...tagOptions.people, ...tagOptions.teams].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
          <div><label htmlFor="f-day" className="label-text">Gün</label><input id="f-day" type="date" name="gun" defaultValue={sp.gun ?? ""} className="input" /></div>
          <button type="submit" className="btn">Filtrele</button>
          {filtered && <Link href={`/panel/etkinlik/${event.slug}/medya`} className="btn btn-ghost">Temizle</Link>}
        </FilterForm>
      )}
      {gallery.items.length === 0 ? <Card><Empty title={filtered ? "Filtreye uyan paylaşım yok" : "Henüz fotoğraf yok"} icon={<Images aria-hidden />} action={filtered && <Link href={`/panel/etkinlik/${slug}/medya`} className="btn">Filtreyi temizle</Link>}>{filtered ? "Başka bir albüm, etiket ya da gün seç." : gallery.albums.length === 0 ? "Önce bir albüm oluştur, sonra fotoğraf paylaş." : "İlk fotoğrafı sen paylaş."}</Empty></Card> : (
        <div className="grid items-start gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((item) => (
            <article key={item.id} className="overflow-hidden bg-surface">
              {item.kind === "video"
                ? <a href={item.imageUrl} target="_blank" rel="noopener noreferrer nofollow" className="link flex aspect-video w-full items-center justify-center gap-2 bg-surface-2">Videoyu aç<ExternalLink aria-hidden className="size-4" /></a>
                // eslint-disable-next-line @next/next/no-img-element -- yüklenen görsel yetkili uçtan gelir
                : <img src={item.imageUrl} alt={item.caption ?? "Etkinlik fotoğrafı"} loading="lazy" className="aspect-video w-full bg-surface-2 object-cover" />}
              <div className="space-y-3 p-4">
                <div>
                  {item.caption && <LongText className="font-medium">{item.caption}</LongText>}
                  <p className="hint">{item.authorName} · {item.albumTitle}{item.albumVisibility === "public" ? " (herkese açık)" : ""} · {formatDateTR(item.createdAt, dateTime)}</p>
                </div>
                {canModerate && (item.status !== "visible" || item.reportCount > 0) && (
                  <div className="notice notice-warn">
                    <div>
                      <p className="flex flex-wrap items-center gap-2"><Badge tone={MEDIA_STATUS[item.status]?.tone}>{MEDIA_STATUS[item.status]?.label ?? item.status}</Badge>{item.reportCount > 0 && `${item.reportCount} bildirim`}</p>
                      {item.reports.length > 0 && (
                        <ul className="mt-2">
                          {item.reports.map((rep) => <li key={rep.id}>{REPORT_REASON_LABEL[rep.reason] ?? rep.reason}, {rep.reporterName}{rep.note ? `: ${rep.note}` : ""}</li>)}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
                {item.comments.length > 0 && (
                  <ul className="space-y-1">
                    {item.comments.map((c) => <li key={c.id}><span className="font-medium">{c.authorName}</span> <span className="text-muted">{c.body}</span></li>)}
                  </ul>
                )}
                {item.tags.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {item.tags.map((t) => (
                      <li key={t.id} className="inline-flex items-center gap-1 border border-line px-2 py-0.5">
                        <a href={`?etiket=${t.targetId}`} className="grid min-h-11 place-items-center">{t.name}</a>
                        {t.canRemove && (
                          <ActionForm inArchive action={untagMediaAction} className="inline">
                            <input type="hidden" name="eventId" value={event.id} />
                            <input type="hidden" name="tagId" value={t.id} />
                            <button type="submit" aria-label={`${t.name} etiketini kaldır`} className="hit grid size-6 place-items-center text-muted hover:text-fg"><X aria-hidden className="size-4" /></button>
                          </ActionForm>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {item.status === "visible" && <TagForm eventId={event.id} mediaId={item.id} options={tagChoices} />}
                <MediaItemActions eventId={event.id} mediaId={item.id} likeCount={item.likeCount} likedByMe={item.likedByMe} status={item.status} canModerate={canModerate} />
              </div>
            </article>
          ))}
        </div>
      )}
      {pager}
    </>
  );
}
