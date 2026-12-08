"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { addAdjustmentAction, approvePayrollAction, markPaidAction, upsertPayrollAction } from "../actions";

const btn = "px-btn bg-band px-3 py-1.5 text-xs text-on-band disabled:opacity-60";

export function UpsertPayrollForm({ eventId, sessions }: { eventId: string; sessions: Array<{ id: string; title: string }> }) {
  const [state, onSubmit, pending] = useKeepForm(upsertPayrollAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Select id="pr-sess" name="sessionId" label="Oturum" options={sessions.map((s) => [s.id, s.title] as const)} />
        <Field id="pr-user" name="userId" label="Eğitmen kullanıcı ID" required />
        <Select id="pr-role" name="role" label="Rol" defaultValue="instructor" options={[["instructor", "Eğitmen"], ["assistant_instructor", "Yardımcı eğitmen"]]} />
        <Field id="pr-min" name="actualMinutes" type="number" min={0} defaultValue={60} label="Gerçekleşen (dk)" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending || sessions.length === 0} className={btn}>Hakediş hesapla / kaydet</button>
    </form>
  );
}

export function PayrollRowActions({ eventId, entryId, status }: { eventId: string; entryId: string; status: string }) {
  const [appState, onApprove, appPending] = useKeepForm(approvePayrollAction);
  const [payState, onPay, payPending] = useKeepForm(markPaidAction);
  const [adjState, onAdj, adjPending] = useKeepForm(addAdjustmentAction);

  return (
    <div className="space-y-2">
      {status === "pending" && (
        <form onSubmit={onApprove} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <button type="submit" disabled={appPending} className={btn}>Onayla</button>
          <FormMessage {...appState} />
        </form>
      )}
      {status === "approved" && (
        <form onSubmit={onPay} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <input name="paymentRef" placeholder="Dekont/ref" className="border border-[var(--border)] px-2 py-1 text-xs" />
          <button type="submit" disabled={payPending} className={btn}>Ödendi</button>
          <FormMessage {...payState} />
        </form>
      )}
      {status !== "pending" && (
        <form onSubmit={onAdj} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <input name="deltaMinutes" type="number" placeholder="+/- dk" className="w-20 border border-[var(--border)] px-2 py-1 text-xs" required />
          <input name="reason" placeholder="Düzeltme gerekçesi" className="border border-[var(--border)] px-2 py-1 text-xs" required />
          <button type="submit" disabled={adjPending} className={btn}>Düzeltme ekle</button>
          <FormMessage {...adjState} />
        </form>
      )}
    </div>
  );
}
