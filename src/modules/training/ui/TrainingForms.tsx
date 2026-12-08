"use client";

import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import {
  addMaterialAction,
  answerQuestionAction,
  askQuestionAction,
  assignInstructorAction,
  createSessionAction,
  deleteSessionAction,
  submitFeedbackAction,
} from "../actions";

const btn = "px-btn bg-band px-4 py-2 text-sm text-on-band disabled:opacity-60";
const btnSm = "px-btn bg-band px-3 py-1.5 text-xs text-on-band disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1.5 text-xs disabled:opacity-60";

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

export function AssignInstructorForm({
  eventId,
  sessionId,
  instructors,
}: {
  eventId: string;
  sessionId: string;
  instructors: Array<{ userId: string; fullName: string; role: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(assignInstructorAction);
  if (instructors.length === 0) {
    return <p className="text-xs text-muted">Atanabilecek eğitmen yok — Üyeler sayfasından eğitmen rolü ekleyin.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <Select
        id={`ai-u-${sessionId}`}
        name="userId"
        label="Eğitmen seç"
        options={instructors.map((i) => [i.userId, `${i.fullName} (${i.role === "assistant_instructor" ? "Yardımcı" : "Eğitmen"})`] as const)}
      />
      <Select
        id={`ai-r-${sessionId}`}
        name="role"
        label="Oturum rolü"
        defaultValue="instructor"
        options={[["instructor", "Eğitmen"], ["assistant_instructor", "Yardımcı eğitmen"]]}
      />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Atanıyor…" : "Eğitmen ata"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function DeleteSessionButton({ eventId, sessionId }: { eventId: string; sessionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(deleteSessionAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <button type="submit" disabled={pending} className={btnSec}>{pending ? "Siliniyor…" : "Oturumu sil"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function AnswerQuestionForm({ eventId, sessionId, questionId }: { eventId: string; sessionId: string; questionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(answerQuestionAction);
  return (
    <form onSubmit={onSubmit} className="mt-2 flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="questionId" value={questionId} />
      <div className="min-w-[220px] flex-1">
        <Field id={`ans-${questionId}`} name="answer" label="Yanıtınız" required />
      </div>
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Kaydediliyor…" : "Yanıtla"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function QuickSessionForms({
  eventId,
  sessionId,
  canTeach,
  canFeedback,
}: {
  eventId: string;
  sessionId: string;
  canTeach: boolean;
  canFeedback: boolean;
}) {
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
          <button type="submit" disabled={mPending} className={btnSm}>Materyal ekle</button>
        </form>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <form onSubmit={onQ} className="space-y-2" noValidate>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <Field id={`q-${sessionId}`} name="question" label="Soru sor" required />
          <FormMessage {...qState} />
          <button type="submit" disabled={qPending} className={btnSm}>Soruyu gönder</button>
        </form>
        {canFeedback && (
          <form onSubmit={onF} className="space-y-2" noValidate>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="sessionId" value={sessionId} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Select id={`f-r-${sessionId}`} name="rating" label="Puan (1–5)" defaultValue="5" options={[["5", "5 — Çok iyi"], ["4", "4 — İyi"], ["3", "3 — Orta"], ["2", "2 — Gelişmeli"], ["1", "1 — Zayıf"]]} />
              <Field id={`f-c-${sessionId}`} name="comment" label="Yorum" />
            </div>
            <FormMessage {...fState} />
            <button type="submit" disabled={fPending} className={btnSm}>Değerlendir</button>
          </form>
        )}
      </div>
    </div>
  );
}
