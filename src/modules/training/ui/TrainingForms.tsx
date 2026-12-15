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
  deleteMaterialAction,
  deleteSessionAction,
  removeInstructorAction,
  submitFeedbackAction,
  updateSessionAction,
} from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSm = "px-btn bg-accent px-3 py-1.5 text-xs text-on-accent disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1.5 text-xs disabled:opacity-60";

export function CreateSessionForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(createSessionAction, { resetOnOk: true });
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

export function EditSessionForm({
  eventId,
  session,
}: {
  eventId: string;
  session: { id: string; title: string; description: string | null; location: string | null; startsAtLocal: string; endsAtLocal: string };
}) {
  const [state, onSubmit, pending] = useKeepForm(updateSessionAction);
  return (
    <details className="border border-[var(--border)] bg-surface-2 p-3 text-xs">
      <summary className="cursor-pointer font-bold">Oturum bilgilerini düzenle</summary>
      <form onSubmit={onSubmit} className="mt-3 space-y-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="sessionId" value={session.id} />
        <Field id={`es-t-${session.id}`} name="title" label="Oturum başlığı" defaultValue={session.title} required />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field id={`es-l-${session.id}`} name="location" label="Konum / salon" defaultValue={session.location ?? ""} />
          <Field id={`es-s-${session.id}`} name="startsAt" type="datetime-local" label="Başlangıç" defaultValue={session.startsAtLocal} required />
          <Field id={`es-e-${session.id}`} name="endsAt" type="datetime-local" label="Bitiş" defaultValue={session.endsAtLocal} required />
        </div>
        <TextArea id={`es-d-${session.id}`} name="description" label="Açıklama" defaultValue={session.description ?? ""} rows={2} />
        <FormMessage {...state} />
        <button type="submit" disabled={pending} className={btnSm}>{pending ? "Kaydediliyor…" : "Değişiklikleri kaydet"}</button>
      </form>
    </details>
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

export function RemoveInstructorButton({
  eventId,
  sessionId,
  userId,
  fullName,
}: {
  eventId: string;
  sessionId: string;
  userId: string;
  fullName: string;
}) {
  const [state, onSubmit, pending] = useKeepForm(removeInstructorAction, {
    confirmMessage: `${fullName} adlı eğitmeni bu oturumdan çıkarmak istediğine emin misin?`,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-1">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} title="Oturumdan çıkar" className="ml-1 font-mono text-[11px] text-danger hover:underline">
        {pending ? "…" : "×"}
      </button>
      {state.error && <span className="text-[11px] text-danger">{state.error}</span>}
    </form>
  );
}

export function DeleteMaterialButton({ eventId, sessionId, materialId }: { eventId: string; sessionId: string; materialId: string }) {
  const [state, onSubmit, pending] = useKeepForm(deleteMaterialAction, {
    confirmMessage: "Bu eğitim materyalini silmek istediğine emin misin?",
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-1">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="materialId" value={materialId} />
      <button type="submit" disabled={pending} className="font-mono text-[11px] text-danger underline underline-offset-2">
        {pending ? "Siliniyor…" : "Sil"}
      </button>
      {state.error && <span className="text-[11px] text-danger">{state.error}</span>}
    </form>
  );
}

export function DeleteSessionButton({ eventId, sessionId }: { eventId: string; sessionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(deleteSessionAction, {
    confirmMessage: "Bu eğitim oturumunu ve bağlı materyal/soruları silmek istediğine emin misin?",
  });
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
  const [state, onSubmit, pending] = useKeepForm(answerQuestionAction, { resetOnOk: true });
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
  const [mState, onMat, mPending] = useKeepForm(addMaterialAction, { resetOnOk: true });
  const [qState, onQ, qPending] = useKeepForm(askQuestionAction, { resetOnOk: true });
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
