"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import {
  addMediaAction,
  commentMediaAction,
  createAlbumAction,
  likeMediaAction,
  moderateMediaAction,
  reportMediaAction,
} from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSm = "px-btn bg-accent px-3 py-1 text-xs text-on-accent disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1 text-xs disabled:opacity-60";

export function CreateAlbumForm({ eventId, canPublic }: { eventId: string; canPublic: boolean }) {
  const [state, onSubmit, pending] = useKeepForm(createAlbumAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="min-w-[200px] flex-1">
        <Field id="alb-title" name="title" label="Albüm başlığı" placeholder="Örn. 1. Gün — Açılış" required />
      </div>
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
      <button type="submit" disabled={pending} className={btn}>{pending ? "Oluşturuluyor…" : "Albüm aç"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function AddMediaForm({
  eventId,
  albums,
}: {
  eventId: string;
  albums: Array<{ id: string; title: string; visibility: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(addMediaAction, { resetOnOk: true });
  if (albums.length === 0) return <p className="text-sm text-muted">Önce bir albüm oluşturun.</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          id="md-alb"
          name="albumId"
          label="Albüm"
          options={albums.map((a) => [a.id, `${a.title} (${a.visibility === "public" ? "Herkese açık" : "Üyeler"})`] as const)}
        />
        <Field id="md-url" name="imageUrl" type="url" label="Görsel URL (https://…)" required />
        <Field id="md-cap" name="caption" label="Açıklama (opsiyonel)" />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Paylaşılıyor…" : "Fotoğraf paylaş"}</button>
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
  const [rState, onRep, rPending] = useKeepForm(reportMediaAction);
  const [mState, onMod, mPending] = useKeepForm(moderateMediaAction);

  return (
    <div className="space-y-3 border-t border-[var(--border)] pt-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={onLike} className="inline-flex items-center gap-1">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="mediaId" value={mediaId} />
          <button type="submit" disabled={lPending || likedByMe} className={btnSec}>
            {likedByMe ? `♥ Beğendin (${likeCount})` : `♡ Beğen (${likeCount})`}
          </button>
          {lState.error && <span className="text-danger">{lState.error}</span>}
        </form>

        <form onSubmit={onRep} className="inline-flex items-center gap-1">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="mediaId" value={mediaId} />
          <select name="reason" defaultValue="inappropriate" className="border border-[var(--border)] bg-surface px-1.5 py-1">
            <option value="inappropriate">Uygunsuz</option>
            <option value="copyright">Telif hakkı</option>
            <option value="privacy">Gizlilik</option>
            <option value="other">Diğer</option>
          </select>
          <button type="submit" disabled={rPending} className={btnSec}>Bildir</button>
          <FormMessage {...rState} />
        </form>

        {canModerate && (
          <form onSubmit={onMod} className="inline-flex items-center gap-1">
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="mediaId" value={mediaId} />
            <select name="status" defaultValue={status} className="border border-[var(--border)] bg-surface px-1.5 py-1">
              <option value="visible">Görünür</option>
              <option value="hidden">Gizle</option>
              <option value="removed">Kaldır</option>
            </select>
            <button type="submit" disabled={mPending} className={btnSm}>Uygula</button>
            <FormMessage {...mState} />
          </form>
        )}
      </div>

      <form onSubmit={onCom} className="flex flex-wrap items-center gap-2" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="mediaId" value={mediaId} />
        <input name="body" placeholder="Yorum yaz…" className="min-w-[180px] flex-1 border border-[var(--border)] bg-surface px-2 py-1" required />
        <button type="submit" disabled={cPending} className={btnSm}>Yorumla</button>
        <FormMessage {...cState} />
      </form>
    </div>
  );
}
