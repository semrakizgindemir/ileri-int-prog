"use client";

import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { applyTeamsAction, previewTeamsAction } from "../actions";

const btn = "px-btn bg-band px-4 py-2 text-sm text-on-band disabled:opacity-60";

export default function TeamControls({
  eventId,
  runs,
}: {
  eventId: string;
  runs: Array<{ id: string; seed: number; status: string; result: Array<{ name: string; members: unknown[] }> }>;
}) {
  const [pState, onPrev, pPending] = useKeepForm(previewTeamsAction);
  const [aState, onApply, aPending] = useKeepForm(applyTeamsAction);
  const drafts = runs.filter((r) => r.status === "draft");

  return (
    <div className="space-y-4">
      <form onSubmit={onPrev} className="flex flex-wrap items-end gap-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <Field id="team-seed" name="seed" type="number" label="Tohum (opsiyonel)" />
        <button type="submit" disabled={pPending} className={btn}>{pPending ? "Hesaplanıyor…" : "Dengeli taslak oluştur"}</button>
      </form>
      <FormMessage {...pState} />

      {drafts.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          {drafts.map((r) => (
            <form key={r.id} onSubmit={onApply} className="flex items-center justify-between gap-3 text-sm">
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="runId" value={r.id} />
              <span className="font-mono">Taslak (tohum: {r.seed}) — {r.result.length} takım</span>
              <button type="submit" disabled={aPending} className={btn}>Uygula</button>
            </form>
          ))}
          <FormMessage {...aState} />
        </div>
      )}
    </div>
  );
}
