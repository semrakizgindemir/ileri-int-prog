"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { addAdjustmentAction, approvePayrollAction, markPaidAction, setRateAction, upsertPayrollAction } from "../actions";

const btn = "px-btn bg-accent px-3 py-1.5 text-xs text-on-accent disabled:opacity-60";

export type InstructorOption = { userId: string; fullName: string; role: string };

export function SetRateForm({ eventId, instructors }: { eventId: string; instructors: InstructorOption[] }) {
  const [state, onSubmit, pending] = useKeepForm(setRateAction);
  if (instructors.length === 0) {
    return <p className="text-sm text-muted">Önce Üyeler sayfasından etkinliğe eğitmen veya yardımcı eğitmen ekleyin.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select
        id="rate-user"
        name="userId"
        label="Eğitmen"
        options={instructors.map((i) => [i.userId, `${i.fullName} (${i.role === "assistant_instructor" ? "Yardımcı" : "Eğitmen"})`] as const)}
      />
      <Field id="rate-val" name="hourlyRate" type="number" step="0.01" min={0} defaultValue={500} label="Kişiye özel saatlik ücret (TL)" required />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Tarifeyi kaydet"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function UpsertPayrollForm({
  eventId,
  sessions,
  instructors,
}: {
  eventId: string;
  sessions: Array<{ id: string; title: string }>;
  instructors: InstructorOption[];
}) {
  const [state, onSubmit, pending] = useKeepForm(upsertPayrollAction);
  if (sessions.length === 0 || instructors.length === 0) {
    return <p className="text-sm text-muted">Hakediş hesaplamak için en az bir eğitim oturumu ve bir eğitmen bulunmalıdır.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Select id="pr-sess" name="sessionId" label="Oturum" options={sessions.map((s) => [s.id, s.title] as const)} />
        <Select
          id="pr-user"
          name="userId"
          label="Eğitmen"
          options={instructors.map((i) => [i.userId, `${i.fullName} (${i.role === "assistant_instructor" ? "Yardımcı" : "Eğitmen"})`] as const)}
        />
        <Select id="pr-role" name="role" label="Hakediş rolü" defaultValue="instructor" options={[["instructor", "Eğitmen"], ["assistant_instructor", "Yardımcı eğitmen"]]} />
        <Field id="pr-min" name="actualMinutes" type="number" min={0} defaultValue={60} label="Gerçekleşen (dk)" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Hesaplanıyor…" : "Hakediş hesapla / kaydet"}</button>
    </form>
  );
}

export function PayrollRowActions({ eventId, entryId, status }: { eventId: string; entryId: string; status: string }) {
  const [appState, onApprove, appPending] = useKeepForm(approvePayrollAction, {
    confirmMessage: "Hakediş kaydı onaylanıp kilitlenecek; sonrasında doğrudan değiştirilemez. Devam edilsin mi?",
  });
  const [payState, onPay, payPending] = useKeepForm(markPaidAction, { resetOnOk: true });
  const [adjState, onAdj, adjPending] = useKeepForm(addAdjustmentAction, { resetOnOk: true });

  return (
    <div className="space-y-2">
      {status === "pending" && (
        <form onSubmit={onApprove} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <button type="submit" disabled={appPending} className={btn}>Onayla ve kilitle</button>
          <FormMessage {...appState} />
        </form>
      )}
      {status === "approved" && (
        <form onSubmit={onPay} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <input name="paymentRef" placeholder="Dekont / referans no" className="border border-[var(--border)] bg-surface px-2 py-1 text-xs" />
          <button type="submit" disabled={payPending} className={btn}>Ödendi işaretle</button>
          <FormMessage {...payState} />
        </form>
      )}
      {status !== "pending" && (
        <form onSubmit={onAdj} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <input name="deltaMinutes" type="number" placeholder="+/- dk" className="w-20 border border-[var(--border)] bg-surface px-2 py-1 text-xs" required />
          <input name="reason" placeholder="Düzeltme gerekçesi" className="border border-[var(--border)] bg-surface px-2 py-1 text-xs" required />
          <button type="submit" disabled={adjPending} className={btn}>Düzeltme ekle</button>
          <FormMessage {...adjState} />
        </form>
      )}
    </div>
  );
}
