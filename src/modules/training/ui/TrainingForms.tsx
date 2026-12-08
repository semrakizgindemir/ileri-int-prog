"use client";

import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { addMaterialAction, askQuestionAction, createSessionAction, submitFeedbackAction } from "../actions";

const btn = "px-btn bg-band px-4 py-2 text-sm text-on-band disabled:opacity-60";

export function CreateSessionForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(createSessionAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="ts-title" name="title" label="Oturum başlığı" required />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="ts-loc" name="location" label="Konum / salon" />
        <Field id="ts-start" name="startsAt" type="datetime-local" label="Başlangıç" required />
        <Field id="ts-end" name="endsAt" type="datetime-local" label="Bitiş" required />
      </div>
      <TextArea id="ts-desc" name="description" label="Açıklama" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Oturum ekle"}</button>
    </form>
  );
}

export function QuickSessionForms({ eventId, sessionId, canTeach }: { eventId: string; sessionId: string; canTeach: boolean }) {
  const [mState, onMat, mPending] = useKeepForm(addMaterialAction);
  const [qState, onQ, qPending] = useKeepForm(askQuestionAction);
  const [fState, onF, fPending] = useKeepForm(submitFeedbackAction);

  return (
    <div className="mt-3 space-y-4 border-t border-[var(--border)] pt-3">
      {canTeach && (
        <form onSubmit={onMat} className="space-y-2" noValidate>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <div className="grid gap-2 sm:grid-cols-3">
            <Field id={`m-t-${sessionId}`} name="title" label="Materyal başlığı" required />
            <Select id={`m-k-${sessionId}`} name="kind" label="Tür" defaultValue="link" options={[["link", "Bağlantı"], ["pdf", "PDF"], ["code", "Kod"], ["video", "Video"], ["note", "Not"]]} />
            <Field id={`m-u-${sessionId}`} name="url" type="url" label="URL (https://…)" />
          </div>
          <FormMessage {...mState} />
          <button type="submit" disabled={mPending} className={btn}>Materyal ekle</button>
        </form>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <form onSubmit={onQ} className="space-y-2" noValidate>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <Field id={`q-${sessionId}`} name="question" label="Soru sor" required />
          <FormMessage {...qState} />
          <button type="submit" disabled={qPending} className={btn}>Gönder</button>
        </form>
        <form onSubmit={onF} className="space-y-2" noValidate>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Select id={`f-r-${sessionId}`} name="rating" label="Puan (1–5)" defaultValue="5" options={[["5", "5"], ["4", "4"], ["3", "3"], ["2", "2"], ["1", "1"]]} />
            <Field id={`f-c-${sessionId}`} name="comment" label="Yorum" />
          </div>
          <FormMessage {...fState} />
          <button type="submit" disabled={fPending} className={btn}>Değerlendir</button>
        </form>
      </div>
    </div>
  );
}
