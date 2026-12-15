"use client";

import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { autoAssignSelectionAction, createCriterionAction, deleteCriterionAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const smBtn = "px-btn bg-surface px-2.5 py-1 text-xs disabled:opacity-60";

export type CriterionItem = { id: string; name: string; weight: number; maxScore: number; sortOrder: number };

export function CriteriaManager({ eventId, criteria }: { eventId: string; criteria: CriterionItem[] }) {
  const [addState, onAdd, addPending] = useKeepForm(createCriterionAction, { resetOnOk: true });
  const [delState, onDel, delPending] = useKeepForm(deleteCriterionAction, {
    confirmMessage: "Bu değerlendirme kriterini silmek istediğine emin misin?",
  });

  return (
    <div className="space-y-4">
      <form onSubmit={onAdd} className="grid gap-3 sm:grid-cols-4" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <div className="sm:col-span-2"><Field id="crit-name" name="name" label="Kriter adı" required /></div>
        <Field id="crit-weight" name="weight" type="number" min={1} max={100} defaultValue={25} label="Ağırlık" required />
        <Field id="crit-max" name="maxScore" type="number" min={1} max={100} defaultValue={100} label="En yüksek puan" required />
        <div className="sm:col-span-4 space-y-2">
          <FormMessage {...addState} />
          <button type="submit" disabled={addPending} className={btn}>{addPending ? "Ekleniyor…" : "Kriter ekle"}</button>
        </div>
      </form>

      {criteria.length > 0 && (
        <ul className="space-y-2">
          {criteria.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 border-2 border-[var(--border)] px-3 py-2 text-sm">
              <span><strong>{c.name}</strong> — ağırlık: {c.weight}, maks: {c.maxScore}</span>
              <form onSubmit={onDel}>
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="criterionId" value={c.id} />
                <button type="submit" disabled={delPending} className={smBtn}>Sil</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <FormMessage {...delState} />
    </div>
  );
}

export function AutoAssignButton({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(autoAssignSelectionAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Hesaplanıyor…" : "Otomatik asil / yedek oluştur"}</button>
      <FormMessage {...state} />
    </form>
  );
}
