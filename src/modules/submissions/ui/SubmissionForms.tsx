"use client";

import UploadProgress from "@/components/ui/UploadProgress";
import { uploadWithProgress } from "@/lib/upload";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/panel/ui";
import Field from "@/components/ui/Field";
import { TextArea } from "@/components/ui/FormControls";
import ImageUpload from "@/components/ui/ImageUpload";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { finalizeVersionAction, reviewGamePublishAction, saveGameAction } from "../actions";

const btn = "btn btn-primary";
const btnSec = "btn btn-sm";

export function GameInfoForm({
  eventId,
  teamId,
  eventSlug,
  initial,
}: {
  eventId: string;
  teamId: string;
  eventSlug: string;
  initial: {
    title: string; description: string; genre: string | null; engine: string | null; githubUrl: string | null; technologies: string | null;
    howToPlay: string | null; memberTasks: string | null; coverUrl: string | null; screenshots: string[]; videoUrl: string | null; downloadUrl: string | null;
  } | null;
}) {
  const shots = initial?.screenshots ?? [];
  const [state, onSubmit, pending] = useKeepForm(saveGameAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="gm-title" name="title" label="Oyun adı" defaultValue={initial?.title ?? ""} required />
        <Field id="gm-genre" name="genre" label="Tür" placeholder="Bulmaca, platform…" defaultValue={initial?.genre ?? ""} />
        <Field id="gm-engine" name="engine" label="Oyun motoru" placeholder="Godot, Unity, Canvas…" defaultValue={initial?.engine ?? ""} />
      </div>
      <Field id="gm-gh" name="githubUrl" type="url" label="GitHub bağlantısı (isteğe bağlı)" defaultValue={initial?.githubUrl ?? ""} placeholder="https://github.com/..." />
      <TextArea id="gm-desc" name="description" label="Oyun açıklaması" defaultValue={initial?.description ?? ""} rows={4} required />
      <TextArea id="gm-how" name="howToPlay" label="Nasıl oynanır? (kontroller)" defaultValue={initial?.howToPlay ?? ""} rows={3} maxLength={2000} />
      <Field id="gm-tech" name="technologies" label="Kullanılan teknolojiler" defaultValue={initial?.technologies ?? ""} maxLength={300} />
      <TextArea id="gm-tasks" name="memberTasks" label="Ekip içi görev dağılımı" defaultValue={initial?.memberTasks ?? ""} rows={3} maxLength={1000} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="gm-video" name="videoUrl" type="url" label="Tanıtım videosu bağlantısı" defaultValue={initial?.videoUrl ?? ""} placeholder="https://…" />
        <Field id="gm-dl" name="downloadUrl" type="url" label="İndirme bağlantısı" defaultValue={initial?.downloadUrl ?? ""} placeholder="https://…" />
      </div>
      <ImageUpload eventSlug={eventSlug} purpose="team" name="coverUrl" label="Kapak görseli" initial={initial?.coverUrl} />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: Math.min(6, shots.length + 2) }, (_, i) => (
          <ImageUpload key={`${i}-${shots[i] ?? ""}`} eventSlug={eventSlug} purpose="team" name={`screenshot${i}`} label={`Ekran görüntüsü ${i + 1}`} initial={shots[i]} />
        ))}
      </div>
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
  const [percent, setPercent] = useState<number | null>(null);
  const busy = percent !== null;
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setMsg({ error: "Önce içinde index.html bulunan bir .zip paketi seçin." });
      return;
    }
    setPercent(0);
    setMsg({});
    try {
      const res = await uploadWithProgress<{ versionNo?: number; fileCount?: number }>(
        `/api/events/${eventSlug}/submission/upload`,
        file,
        { "content-type": "application/octet-stream", "x-version-notes": encodeURIComponent(notes) },
        setPercent,
      );
      if (!res.ok) {
        setMsg({ error: res.data.error ?? "Yükleme başarısız." });
      } else {
        setMsg({ ok: `Sürüm v${res.data.versionNo} yüklendi (${res.data.fileCount} dosya). Jüri için kesinleştirebilirsiniz.` });
        setNotes("");
        setFile(null);
        router.refresh();
      }
    } catch {
      setMsg({ error: "Ağ hatası oluştu; lütfen tekrar deneyin." });
    } finally {
      setPercent(null);
    }
  }

  return (
    <form onSubmit={onUpload} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="html5-zip" className="label-text">HTML5 oyun paketi (.zip, kökte index.html)</label>
          <input
            id="html5-zip"
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="ver-notes" className="label-text">Sürüm notu (isteğe bağlı)</label>
          <input
            id="ver-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Örn. Ses efektleri eklendi"
            className="input"
          />
        </div>
      </div>
      <UploadProgress percent={percent} />
      <FormMessage {...msg} />
      <button type="submit" disabled={busy || !file} className={btn}><Upload aria-hidden />{busy ? "Yükleniyor…" : "Yeni HTML5 sürümü yükle"}</button>
      {!file && !busy && <p className="hint">Önce oyununun ZIP paketini seç.</p>}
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
  const [state, onSubmit, pending] = useKeepForm(finalizeVersionAction, { toast: true });
  if (isFinal) return <Badge tone="ok">Kesinleşen sürüm</Badge>;
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="versionId" value={versionId} />
      <button type="submit" disabled={pending} className={btnSec}>{pending ? "İşleniyor…" : "Jüri için kesinleştir"}</button>
      <FormMessage error={state.error} />
    </form>
  );
}

/** Yayın kararı: yayınlama ve ret ayrı pencerelerde (Modal) kullanılır. */
export function ReviewDecisionForm({ eventId, gameId, decision }: { eventId: string; gameId: string; decision: "published" | "rejected" }) {
  const [state, onSubmit, pending] = useKeepForm(reviewGamePublishAction);
  const publish = decision === "published";
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="decision" value={decision} />
      <TextArea id={`rv-${decision}-${gameId}`} name="note" label={publish ? "Yayın notu (isteğe bağlı)" : "Ret gerekçesi"} rows={3} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={publish ? btn : "btn btn-danger"}>
        {pending ? "İşleniyor…" : publish ? "Yayınla" : "Reddet"}
      </button>
    </form>
  );
}
