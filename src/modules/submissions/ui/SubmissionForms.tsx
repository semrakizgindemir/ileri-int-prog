"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Field from "@/components/ui/Field";
import { TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { finalizeVersionAction, reviewGamePublishAction, saveGameAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSm = "px-btn bg-accent px-3 py-1.5 text-xs text-on-accent disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1.5 text-xs disabled:opacity-60";

export function GameInfoForm({
  eventId,
  teamId,
  initial,
}: {
  eventId: string;
  teamId: string;
  initial: { title: string; description: string; genre: string | null; engine: string | null; githubUrl: string | null } | null;
}) {
  const [state, onSubmit, pending] = useKeepForm(saveGameAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="gm-title" name="title" label="Oyun adı" defaultValue={initial?.title ?? ""} required />
        <Field id="gm-genre" name="genre" label="Tür (örn. Bulmaca, Platform)" defaultValue={initial?.genre ?? ""} />
        <Field id="gm-engine" name="engine" label="Motor (örn. Godot, Unity, Canvas)" defaultValue={initial?.engine ?? ""} />
      </div>
      <Field id="gm-gh" name="githubUrl" type="url" label="GitHub bağlantısı (opsiyonel)" defaultValue={initial?.githubUrl ?? ""} placeholder="https://github.com/..." />
      <TextArea id="gm-desc" name="description" label="Oyun açıklaması ve kontroller" defaultValue={initial?.description ?? ""} rows={4} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>
        {pending ? "Kaydediliyor…" : initial ? "Oyun bilgilerini güncelle" : "Oyun kaydı oluştur"}
      </button>
    </form>
  );
}

export function UploadHtml5ZipForm({ eventSlug }: { eventSlug: string }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setMsg({ error: "Önce içinde index.html bulunan bir .zip paketi seçin." });
      return;
    }
    setBusy(true);
    setMsg({});
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(`/api/events/${eventSlug}/submission/upload`, {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          "x-version-notes": encodeURIComponent(notes),
        },
        body: buf,
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; versionNo?: number; fileCount?: number };
      if (!res.ok) {
        setMsg({ error: json.error ?? "Yükleme başarısız." });
      } else {
        setMsg({ ok: `Sürüm v${json.versionNo} yüklendi (${json.fileCount} dosya). Jüri için kesinleştirebilirsiniz.` });
        setNotes("");
        setFile(null);
        router.refresh();
      }
    } catch {
      setMsg({ error: "Ağ hatası oluştu; lütfen tekrar deneyin." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onUpload} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="html5-zip" className="mb-1 block text-sm font-medium">HTML5 oyun paketi (.zip, kökte index.html)</label>
          <input
            id="html5-zip"
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="ver-notes" className="mb-1 block text-sm font-medium">Sürüm notu (opsiyonel)</label>
          <input
            id="ver-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Örn. Ses efektleri eklendi"
            className="w-full border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm"
          />
        </div>
      </div>
      <FormMessage {...msg} />
      <button type="submit" disabled={busy || !file} className={btn}>{busy ? "Yükleniyor…" : "Yeni HTML5 sürümü yükle"}</button>
    </form>
  );
}

export function FinalizeVersionButton({
  eventId,
  teamId,
  versionId,
  isFinal,
}: {
  eventId: string;
  teamId: string;
  versionId: string;
  isFinal: boolean;
}) {
  const [state, onSubmit, pending] = useKeepForm(finalizeVersionAction);
  if (isFinal) return <span className="border-2 border-[var(--border)] bg-surface-2 px-2 py-0.5 font-mono text-xs font-bold">Kesinleşen sürüm ✓</span>;
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="versionId" value={versionId} />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "İşleniyor…" : "Jüri için kesinleştir"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function ReviewPublishForm({ eventId, gameId, status }: { eventId: string; gameId: string; status: string }) {
  const [pubState, onPub, pubPending] = useKeepForm(reviewGamePublishAction);
  const [rejState, onRej, rejPending] = useKeepForm(reviewGamePublishAction, {
    confirmMessage: "Bu oyunu yayın onayı aşamasında reddetmek istediğine emin misin?",
  });
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {status !== "published" && (
        <form onSubmit={onPub} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="gameId" value={gameId} />
          <input type="hidden" name="decision" value="published" />
          <input name="note" placeholder="Yayın notu (opsiyonel)" className="border border-[var(--border)] bg-surface px-2 py-1 text-xs" />
          <button type="submit" disabled={pubPending} className={btnSm}>{pubPending ? "Yayınlanıyor…" : "Yayınla"}</button>
          <FormMessage {...pubState} />
        </form>
      )}
      {status !== "rejected" && (
        <form onSubmit={onRej} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="gameId" value={gameId} />
          <input type="hidden" name="decision" value="rejected" />
          <input name="note" placeholder="Red gerekçesi" className="border border-[var(--border)] bg-surface px-2 py-1 text-xs" />
          <button type="submit" disabled={rejPending} className={btnSec}>Reddet</button>
          <FormMessage {...rejState} />
        </form>
      )}
    </div>
  );
}
