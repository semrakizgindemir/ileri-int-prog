"use client";

import { Flag, Heart, Send } from "lucide-react";
import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import Modal from "@/components/ui/Modal";
import ImageUpload from "@/components/ui/ImageUpload";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import {
  addMediaAction,
  commentMediaAction,
  createAlbumAction,
  likeMediaAction,
  moderateMediaAction,
  reportMediaAction,
  tagMediaAction,
} from "../actions";

const btn = "btn btn-primary";

export function CreateAlbumForm({ eventId, canPublic }: { eventId: string; canPublic: boolean }) {
  const [state, onSubmit, pending] = useKeepForm(createAlbumAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="alb-title" name="title" label="Albüm başlığı" placeholder="Örn. 1. gün, açılış" required />
      {canPublic ? (
        <Select
          id="alb-vis"
          name="visibility"
          label="Görünürlük"
          defaultValue="members"
          options={[["members", "Yalnızca üyeler"], ["public", "Herkese açık (canlı duvar)"]]}
        />
      ) : (
        <input type="hidden" name="visibility" value="members" />
      )}
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Oluşturuluyor…" : "Albüm oluştur"}</button>
    </form>
  );
}

export function AddMediaForm({
  eventId,
  eventSlug,
  albums,
}: {
  eventId: string;
  eventSlug: string;
  albums: Array<{ id: string; title: string; visibility: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(addMediaAction, { resetOnOk: true });
  if (albums.length === 0) return <p className="text-muted">Önce bir albüm oluşturun.</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="space-y-4">
        <Select
          id="md-alb"
          name="albumId"
          label="Albüm"
          options={albums.map((a) => [a.id, `${a.title} (${a.visibility === "public" ? "Herkese açık" : "Üyeler"})`] as const)}
        />
        <ImageUpload key={state.ok ?? ""} eventSlug={eventSlug} purpose="media" name="imageUrl" label="Fotoğraf" />
        <Field id="md-video" name="videoUrl" type="url" label="veya video bağlantısı (https://…)" />
        <Field id="md-cap" name="caption" label="Açıklama (isteğe bağlı)" />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Paylaşılıyor…" : "Paylaş"}</button>
    </form>
  );
}

export function MediaItemActions({
  eventId,
  mediaId,
  likeCount,
  likedByMe,
  status,
  canModerate,
}: {
  eventId: string;
  mediaId: string;
  likeCount: number;
  likedByMe: boolean;
  status: string;
  canModerate: boolean;
}) {
  const [lState, onLike, lPending] = useKeepForm(likeMediaAction);
  const [cState, onCom, cPending] = useKeepForm(commentMediaAction, { resetOnOk: true });
  const [mState, onMod, mPending] = useKeepForm(moderateMediaAction, { toast: true });

  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <form onSubmit={onLike} className="inline-flex items-center gap-1">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="mediaId" value={mediaId} />
          <button type="submit" disabled={lPending || likedByMe} className="btn btn-ghost btn-sm" aria-label={likedByMe ? `Beğendin, ${likeCount} beğeni` : `Beğen, ${likeCount} beğeni`}>
            <Heart aria-hidden className={likedByMe ? "fill-current text-danger" : ""} />{likeCount}
          </button>
          {lState.error && <span className="text-[0.9375rem] text-danger">{lState.error}</span>}
        </form>
        <Modal inArchive size="sm" className="btn btn-ghost btn-sm" title="Fotoğrafı bildir" trigger={<><Flag aria-hidden />Bildir</>}>
          <ReportForm eventId={eventId} mediaId={mediaId} />
        </Modal>
        {canModerate && (
          <form data-open onSubmit={onMod} className="ml-auto inline-flex items-center gap-2">
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="mediaId" value={mediaId} />
            <select key={status} name="status" defaultValue={status} disabled={mPending} aria-label="Yayın durumu" className="input input-sm" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
              <option value="visible">Görünür</option>
              <option value="hidden">Gizli</option>
              <option value="removed">Kaldırıldı</option>
            </select>
            {mState.error && <span className="text-[0.9375rem] text-danger">{mState.error}</span>}
          </form>
        )}
      </div>

      <form onSubmit={onCom} className="flex items-center gap-2" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="mediaId" value={mediaId} />
        <input name="body" placeholder="Yorum yaz…" aria-label="Yorum" className="input input-sm min-w-0 flex-1" required />
        <button type="submit" disabled={cPending} className="btn btn-icon btn-sm" aria-label="Yorumu gönder"><Send aria-hidden /></button>
      </form>
      <FormMessage error={cState.error} />
    </div>
  );
}

function ReportForm({ eventId, mediaId }: { eventId: string; mediaId: string }) {
  const [state, onSubmit, pending] = useKeepForm(reportMediaAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="mediaId" value={mediaId} />
      <Select id={`rep-${mediaId}`} name="reason" label="Neden" defaultValue="inappropriate" options={[["inappropriate", "Uygunsuz içerik"], ["copyright", "Telif hakkı"], ["privacy", "Gizlilik ihlali"], ["other", "Diğer"]]} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-danger">{pending ? "Gönderiliyor…" : "Bildir"}</button>
    </form>
  );
}

export function TagForm({ eventId, mediaId, options }: { eventId: string; mediaId: string; options: Array<readonly [string, string]> }) {
  const [state, onSubmit, pending] = useKeepForm(tagMediaAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="mediaId" value={mediaId} />
      <div className="min-w-40 flex-1"><Select id={`tag-${mediaId}`} name="target" label="Kişi veya takım etiketle" options={[["", "Seçin…"], ...options]} /></div>
      <button type="submit" disabled={pending} className="btn btn-sm">Etiketle</button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}
