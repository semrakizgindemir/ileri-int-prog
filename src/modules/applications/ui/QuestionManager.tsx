"use client";

import { Trash2 } from "lucide-react";
import ActionForm from "@/components/ui/ActionForm";
import ConfirmButton from "@/components/ui/ConfirmButton";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { addQuestionAction, removeQuestionAction } from "../actions";

export default function QuestionManager({ eventId, questions }: { eventId: string; questions: Array<{ id: string; label: string; required: boolean }> }) {
  const [state, onSubmit, pending] = useKeepForm(addQuestionAction);
  return (
    <div className="space-y-4">
      {questions.length === 0 ? <p className="hint">Ek soru yok.</p> : (
        <ul className="divide-y divide-line">
          {questions.map((q) => (
            <li key={q.id} className="flex items-center justify-between gap-3 py-2">
              <span>{q.label}{q.required && <span className="hint"> · zorunlu</span>}</span>
              <ActionForm action={removeQuestionAction}>
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="questionId" value={q.id} />
                <ConfirmButton className="btn btn-ghost btn-icon btn-sm" message={`"${q.label}" sorusu formdan kaldırılacak. Verilmiş yanıtlar başvurularda kalır.`} confirmLabel="Kaldır"><Trash2 aria-hidden /><span className="sr-only">Kaldır: {q.label}</span></ConfirmButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <div className="min-w-60 flex-1"><Field id="question-label" name="label" label="Yeni soru" maxLength={200} required /></div>
        <label className="flex h-10 items-center gap-2"><input type="checkbox" name="required" />Zorunlu</label>
        <button type="submit" disabled={pending} className="btn">{pending ? "Ekleniyor…" : "Soru ekle"}</button>
      </form>
      <FormMessage {...state} />
    </div>
  );
}
