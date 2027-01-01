"use client";

import { Trash2 } from "lucide-react";
import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import {
  addDevlogAction,
  addTaskAction,
  answerSupportAction,
  closeSupportAction,
  createSupportAction,
  deleteTaskAction,
  extendDeadlineAction,
  setDeadlineAction,
  setGithubRepoAction,
  setThemeAction,
  updateTaskStatusAction,
} from "../actions";

const btn = "btn btn-primary";

export function SetThemeForm({ eventId, defaultTheme, defaultRevealAt }: { eventId: string; defaultTheme?: string; defaultRevealAt?: string }) {
  const [state, onSubmit, pending] = useKeepForm(setThemeAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="jam-theme" name="theme" label="Yarışma teması" defaultValue={defaultTheme ?? ""} required />
        <Field id="jam-reveal" name="revealAt" type="datetime-local" label="Otomatik açıklanma zamanı" defaultValue={defaultRevealAt ?? ""} required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Temayı kaydet"}</button>
    </form>
  );
}

export function SetDeadlineForm({ eventId, defaultDeadline }: { eventId: string; defaultDeadline?: string }) {
  const [state, onSubmit, pending] = useKeepForm(setDeadlineAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="jam-dl" name="submissionDeadline" type="datetime-local" label="Teslim son tarihi" defaultValue={defaultDeadline ?? ""} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Son tarihi kaydet"}</button>
    </form>
  );
}

export function ExtendDeadlineForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(extendDeadlineAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="jam-ext" name="extendedDeadline" type="datetime-local" label="Yeni (uzatılmış) son tarih" required />
        <Field id="jam-ext-r" name="reason" label="Uzatma gerekçesi (denetlenir)" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Uzatılıyor…" : "Süreyi uzat"}</button>
    </form>
  );
}

export function AddTaskForm({
  eventId,
  teamId,
  members = [],
}: {
  eventId: string;
  teamId: string;
  members?: Array<{ userId: string; fullName: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(addTaskAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <div className="grid gap-4">
        <Field id="tk-title" name="title" label="Görev başlığı" required />
        <Field id="tk-desc" name="description" label="Açıklama (isteğe bağlı)" />
        {members.length > 0 && (
          <Select
            id="tk-assignee"
            name="assigneeId"
            label="Atanan üye (isteğe bağlı)"
            defaultValue=""
            options={[["", "Atanmadı"] as const, ...members.map((m) => [m.userId, m.fullName] as const)]}
          />
        )}
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Görev ekle"}</button>
    </form>
  );
}

export function DeleteTaskButton({ eventId, teamId, taskId }: { eventId: string; teamId: string; taskId: string }) {
  const [state, onSubmit, pending] = useKeepForm(deleteTaskAction, {
    confirmMessage: "Bu görev silinecek.",
    confirmLabel: "Sil",
    danger: true,
    toast: true,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-1">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="taskId" value={taskId} />
      <button type="submit" disabled={pending} className="btn btn-ghost btn-icon btn-sm" aria-label="Görevi sil" title="Görevi sil">
        <Trash2 aria-hidden />
      </button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function TaskStatusControl({ eventId, teamId, taskId, status }: { eventId: string; teamId: string; taskId: string; status: string }) {
  const [state, onSubmit, pending] = useKeepForm(updateTaskStatusAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="taskId" value={taskId} />
      <select key={status} name="status" defaultValue={status} disabled={pending} aria-label="Görev durumu" className="input input-sm" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        <option value="todo">Yapılacak</option>
        <option value="doing">Yapılıyor</option>
        <option value="done">Tamamlandı</option>
      </select>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function AddDevlogForm({ eventId, teamId }: { eventId: string; teamId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addDevlogAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <TextArea id="dl-body" name="body" label="Bugün ne yaptınız?" rows={4} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Paylaşılıyor…" : "Devlog ekle"}</button>
    </form>
  );
}

export function SetGithubRepoForm({ eventId, teamId, currentUrl }: { eventId: string; teamId: string; currentUrl?: string | null }) {
  const [state, onSubmit, pending] = useKeepForm(setGithubRepoAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <div className="min-w-[260px] flex-1">
        <Field id="gh-repo" name="githubRepoUrl" type="url" label="Takım GitHub deposu" defaultValue={currentUrl ?? ""} placeholder="https://github.com/kullanici/oyun" required />
      </div>
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Depoyu kaydet"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function CreateSupportForm({ eventId, teamId }: { eventId: string; teamId: string }) {
  const [state, onSubmit, pending] = useKeepForm(createSupportAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          id="sp-cat"
          name="category"
          label="Kategori"
          defaultValue="technical"
          options={[["technical", "Teknik"], ["rules", "Kurallar"], ["other", "Diğer"]]}
        />
        <div className="sm:col-span-2">
          <Field id="sp-subj" name="subject" label="Konu" required />
        </div>
      </div>
      <TextArea id="sp-body" name="body" label="Sorun / soru detayı" rows={3} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Gönderiliyor…" : "Destek talebi aç"}</button>
    </form>
  );
}

export function AnswerSupportForm({ eventId, requestId }: { eventId: string; requestId: string }) {
  const [state, onSubmit, pending] = useKeepForm(answerSupportAction, { resetOnOk: true, toast: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="requestId" value={requestId} />
      <TextArea id={`ans-sp-${requestId}`} name="answer" label="Yanıt" rows={4} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Yanıtla"}</button>
    </form>
  );
}

export function CloseSupportButton({ eventId, requestId }: { eventId: string; requestId: string }) {
  const [state, onSubmit, pending] = useKeepForm(closeSupportAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="requestId" value={requestId} />
      <button type="submit" disabled={pending} className="btn btn-sm">
        {pending ? "Kapatılıyor…" : "Talebi kapat"}
      </button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}
