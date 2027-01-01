"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import Modal from "@/components/ui/Modal";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { addAdjustmentAction, approvePayrollAction, markPaidAction, setRateAction, upsertPayrollAction } from "../actions";

const btn = "btn btn-primary";

export type InstructorOption = { userId: string; fullName: string; role: string };

export function SetRateForm({ eventId, instructors }: { eventId: string; instructors: InstructorOption[] }) {
  const [state, onSubmit, pending] = useKeepForm(setRateAction);
  if (instructors.length === 0) {
    return <p className="text-muted">Önce Üyeler sayfasından etkinliğe eğitmen veya yardımcı eğitmen ekleyin.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select
        id="rate-user"
        name="userId"
        label="Eğitmen"
        options={instructors.map((i) => [i.userId, `${i.fullName} (${i.role === "assistant_instructor" ? "Yardımcı" : "Eğitmen"})`] as const)}
      />
      <Field id="rate-val" name="hourlyRate" type="number" step="0.01" min={0} defaultValue={500} label="Saatlik ücret (TL)" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Tarifeyi kaydet"}</button>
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
    return <p className="text-muted">Hakediş hesaplamak için en az bir eğitim oturumu ve bir eğitmen bulunmalıdır.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-2">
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
      <button type="submit" disabled={pending} className={btn}>{pending ? "Hesaplanıyor…" : "Hesapla ve kaydet"}</button>
    </form>
  );
}

export function PayrollRowActions({ eventId, entryId, status }: { eventId: string; entryId: string; status: string }) {
  const [state, onApprove, pending] = useKeepForm(approvePayrollAction, {
    confirmMessage: "Hakediş onaylanıp kilitlenecek. Sonrasında yalnızca gerekçeli düzeltme eklenebilir.",
    confirmLabel: "Onayla ve kilitle",
    toast: true,
  });
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {status === "pending" && (
        <form onSubmit={onApprove} className="inline-flex items-center gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <button type="submit" disabled={pending} className="btn btn-sm">Onayla</button>
          <FormMessage error={state.error} />
        </form>
      )}
      {status === "approved" && (
        <Modal inArchive size="sm" className="btn btn-sm" trigger="Ödendi işaretle" title="Ödemeyi işaretle"><MarkPaidForm eventId={eventId} entryId={entryId} /></Modal>
      )}
      {status !== "pending" && (
        <Modal inArchive size="sm" className="btn btn-ghost btn-sm" trigger="Düzelt" title="Düzeltme ekle" description="Onaylı kayıt değişmez, fark ayrı satır olarak eklenir."><AdjustmentForm eventId={eventId} entryId={entryId} /></Modal>
      )}
    </div>
  );
}

function MarkPaidForm({ eventId, entryId }: { eventId: string; entryId: string }) {
  const [state, onSubmit, pending] = useKeepForm(markPaidAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="entryId" value={entryId} />
      <Field id={`pay-${entryId}`} name="paymentRef" label="Dekont / referans no" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Ödendi işaretle"}</button>
    </form>
  );
}

function AdjustmentForm({ eventId, entryId }: { eventId: string; entryId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addAdjustmentAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="entryId" value={entryId} />
      <Field id={`adj-m-${entryId}`} name="deltaMinutes" type="number" label="Süre farkı (dk, eksi olabilir)" required />
      <Field id={`adj-r-${entryId}`} name="reason" label="Gerekçe" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Düzeltme ekle"}</button>
    </form>
  );
}
