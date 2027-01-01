"use client";

import { Trash2, X } from "lucide-react";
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

const btn = "btn btn-primary";

export function CreateSessionForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(createSessionAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="sessionId" value={session.id} />
        <Field id={`es-t-${session.id}`} name="title" label="Oturum başlığı" defaultValue={session.title} required />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field id={`es-l-${session.id}`} name="location" label="Konum / salon" defaultValue={session.location ?? ""} />
          <Field id={`es-s-${session.id}`} name="startsAt" type="datetime-local" label="Başlangıç" defaultValue={session.startsAtLocal} required />
          <Field id={`es-e-${session.id}`} name="endsAt" type="datetime-local" label="Bitiş" defaultValue={session.endsAtLocal} required />
        </div>
        <TextArea id={`es-d-${session.id}`} name="description" label="Açıklama" defaultValue={session.description ?? ""} rows={3} />
        <FormMessage {...state} />
        <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Değişiklikleri kaydet"}</button>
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
    return <p className="text-muted">Atanabilecek eğitmen yok. Üyeler sayfasından eğitmen rolü ekleyin.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Atanıyor…" : "Eğitmen ata"}</button>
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
    confirmMessage: `${fullName} bu oturumdan çıkarılacak.`,
    confirmLabel: "Çıkar",
    danger: true,
    toast: true,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-1">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} aria-label={`${fullName} oturumdan çıkar`} title="Oturumdan çıkar" className="grid size-5 cursor-pointer place-items-center text-muted hover:text-danger">
        <X aria-hidden className="size-3.5" />
      </button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function DeleteMaterialButton({ eventId, sessionId, materialId }: { eventId: string; sessionId: string; materialId: string }) {
  const [state, onSubmit, pending] = useKeepForm(deleteMaterialAction, {
    confirmMessage: "Bu eğitim materyali silinecek.",
    confirmLabel: "Sil",
    danger: true,
    toast: true,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-1">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="materialId" value={materialId} />
      <button type="submit" disabled={pending} className="btn btn-ghost btn-icon btn-sm" aria-label="Materyali sil" title="Materyali sil">
        <Trash2 aria-hidden />
      </button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function DeleteSessionButton({ eventId, sessionId }: { eventId: string; sessionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(deleteSessionAction, {
    confirmMessage: "Oturum, bağlı materyal ve sorularla birlikte silinecek.",
    confirmLabel: "Oturumu sil",
    danger: true,
    toast: true,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <button type="submit" disabled={pending} className="btn btn-ghost btn-icon btn-sm" aria-label="Oturumu sil" title="Oturumu sil"><Trash2 aria-hidden /></button>
      <FormMessage error={state.error} />
    </form>
  );
}

export function AnswerQuestionForm({ eventId, sessionId, questionId }: { eventId: string; sessionId: string; questionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(answerQuestionAction, { resetOnOk: true, toast: true });
  return (
    <form onSubmit={onSubmit} className="mt-2 flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="questionId" value={questionId} />
      <div className="min-w-[220px] flex-1">
        <Field id={`ans-${questionId}`} name="answer" label="Yanıtınız" required />
      </div>
      <button type="submit" disabled={pending} className="btn">{pending ? "Kaydediliyor…" : "Yanıtla"}</button>
      <FormMessage error={state.error} />
    </form>
  );
}

export function AddMaterialForm({ eventId, sessionId }: { eventId: string; sessionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addMaterialAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <Field id={`m-t-${sessionId}`} name="title" label="Materyal başlığı" required />
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <Select id={`m-k-${sessionId}`} name="kind" label="Tür" defaultValue="link" options={[["link", "Bağlantı"], ["pdf", "PDF"], ["code", "Kod"], ["video", "Video"], ["note", "Not"]]} />
        <Field id={`m-u-${sessionId}`} name="url" type="url" label="Adres (https://…)" />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Materyal ekle"}</button>
    </form>
  );
}

export function AskQuestionForm({ eventId, sessionId }: { eventId: string; sessionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(askQuestionAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <TextArea id={`q-${sessionId}`} name="question" label="Sorun" rows={3} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Gönderiliyor…" : "Soruyu gönder"}</button>
    </form>
  );
}

export function SessionFeedbackForm({ eventId, sessionId }: { eventId: string; sessionId: string }) {
  const [state, onSubmit, pending] = useKeepForm(submitFeedbackAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <Select id={`f-r-${sessionId}`} name="rating" label="Puan" defaultValue="5" options={[["5", "5 (çok iyi)"], ["4", "4 (iyi)"], ["3", "3 (orta)"], ["2", "2 (gelişmeli)"], ["1", "1 (zayıf)"]]} />
      <TextArea id={`f-c-${sessionId}`} name="comment" label="Yorum (isteğe bağlı)" rows={3} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Gönderiliyor…" : "Değerlendirmeyi gönder"}</button>
    </form>
  );
}
