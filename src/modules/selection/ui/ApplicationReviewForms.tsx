"use client";

import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { refreshGithubAction, saveEvaluationAction, setManualDecisionAction, verifyStudentStatusAction } from "../actions";
import type { CriterionItem } from "./SelectionControls";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";

export function StudentStatusForm({ eventId, applicationId, current }: { eventId: string; applicationId: string; current: string }) {
  const [state, onSubmit, pending] = useKeepForm(verifyStudentStatusAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <Select id="studentStatus" name="studentStatus" label="Transkript / öğrenci durumu" defaultValue={current}
        options={[["pending", "İnceleme bekliyor"], ["verified", "Doğrulandı"], ["rejected", "Reddedildi"]]} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Durumu kaydet"}</button>
    </form>
  );
}

export function RefreshGithubForm({ eventId, applicationId }: { eventId: string; applicationId: string }) {
  const [state, onSubmit, pending] = useKeepForm(refreshGithubAction);
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Sorgulanıyor…" : "GitHub verisini güncelle"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function EvaluationForm(props: {
  eventId: string; applicationId: string; criteria: CriterionItem[];
  initialScores: Record<string, number>; initialNote: string;
}) {
  const [state, onSubmit, pending] = useKeepForm(saveEvaluationAction);
  if (props.criteria.length === 0) {
    return <p className="text-sm text-muted">Puanlama için önce başvuru listesi sayfasından en az bir değerlendirme kriteri ekleyin.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={props.eventId} />
      <input type="hidden" name="applicationId" value={props.applicationId} />
      <div className="grid gap-3 sm:grid-cols-2">
        {props.criteria.map((c) => (
          <Field key={c.id} id={`sc-${c.id}`} name={`score_${c.id}`} type="number" min={0} max={c.maxScore}
            label={`${c.name} (0–${c.maxScore}, ağırlık ${c.weight})`} defaultValue={props.initialScores[c.id] ?? ""} required />
        ))}
      </div>
      <TextArea id="privateNote" name="privateNote" label="Özel organizatör notu (aday görmez)" defaultValue={props.initialNote} maxLength={2000} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Puanımı kaydet"}</button>
    </form>
  );
}

export function ManualDecisionForm(props: {
  eventId: string; applicationId: string; currentDecision: string; currentRank: string; currentReason: string;
}) {
  const [state, onSubmit, pending] = useKeepForm(setManualDecisionAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={props.eventId} />
      <input type="hidden" name="applicationId" value={props.applicationId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select id="decision" name="decision" label="Karar" defaultValue={props.currentDecision}
          options={[["accepted", "Asil (Kabul)"], ["waitlisted", "Yedek"], ["rejected", "Ret"]]} />
        <Field id="rankOrder" name="rankOrder" type="number" min={1} label="Sıra no (opsiyonel)" defaultValue={props.currentRank} />
      </div>
      <TextArea id="reason" name="reason" label="Gerekçe (zorunlu, en az 5 karakter)" defaultValue={props.currentReason} maxLength={1000} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Manuel kararı kaydet"}</button>
    </form>
  );
}
