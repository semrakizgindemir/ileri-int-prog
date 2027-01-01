"use client";

import { Trash2, Wand2 } from "lucide-react";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { autoAssignSelectionAction, createCriterionAction, deleteCriterionAction, previewAutoAssignAction } from "../actions";

const btn = "btn btn-primary";

export type CriterionItem = { id: string; name: string; weight: number; maxScore: number; sortOrder: number };

export function CriteriaManager({ eventId, criteria }: { eventId: string; criteria: CriterionItem[] }) {
  const [addState, onAdd, addPending] = useKeepForm(createCriterionAction, { resetOnOk: true });
  const [delState, onDel, delPending] = useKeepForm(deleteCriterionAction, {
    confirmMessage: "Bu değerlendirme kriteri silinecek.",
    confirmLabel: "Sil",
    danger: true,
    toast: true,
  });

  return (
    <div className="space-y-5">
      <form onSubmit={onAdd} className="grid gap-4 sm:grid-cols-4" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <div className="sm:col-span-2"><Field id="crit-name" name="name" label="Kriter adı" required /></div>
        <Field id="crit-weight" name="weight" type="number" min={1} max={100} defaultValue={25} label="Ağırlık" required />
        <Field id="crit-max" name="maxScore" type="number" min={1} max={100} defaultValue={100} label="En yüksek puan" required />
        <div className="space-y-3 sm:col-span-4">
          <FormMessage {...addState} />
          <button type="submit" disabled={addPending} className="btn">{addPending ? "Ekleniyor…" : "Kriter ekle"}</button>
        </div>
      </form>

      {criteria.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {criteria.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="font-medium">{c.name}</span>
              <span className="ml-auto text-muted tabular-nums">ağırlık {c.weight} · en çok {c.maxScore} puan</span>
              <form onSubmit={onDel}>
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="criterionId" value={c.id} />
                <button type="submit" disabled={delPending} className="btn btn-ghost btn-icon btn-sm" aria-label={`${c.name} kriterini sil`}><Trash2 aria-hidden /></button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <FormMessage error={delState.error} />
    </div>
  );
}

export function AutoAssignButton({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(autoAssignSelectionAction, { toast: true, confirmMessage: previewAutoAssignAction, confirmLabel: "Kararları kaydet" });
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className={btn}><Wand2 aria-hidden />{pending ? "Hesaplanıyor…" : "Asil ve yedekleri belirle"}</button>
      <FormMessage error={state.error} />
    </form>
  );
}
