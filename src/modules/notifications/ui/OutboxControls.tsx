"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { dispatchAnnouncementsNowAction, retryOutboxAction, runOutboxNowAction } from "../actions";

const btn = "btn btn-primary";
const btnSec = "btn btn-sm";

export function RunOutboxNowButton() {
  const [state, onSubmit, pending] = useKeepForm(runOutboxNowAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <button type="submit" disabled={pending} className={btn}>{pending ? "İşleniyor…" : "Bekleyenleri şimdi gönder"}</button>
      <FormMessage error={state.error} />
    </form>
  );
}

export function RetryOutboxButton({ outboxId }: { outboxId: string }) {
  const [state, onSubmit, pending] = useKeepForm(retryOutboxAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="outboxId" value={outboxId} />
      <button type="submit" disabled={pending} className={btnSec}>{pending ? "Alınıyor…" : "Yeniden dene"}</button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function DispatchDueAnnouncementsButton({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(dispatchAnnouncementsNowAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className="btn">
        {pending ? "Gönderiliyor…" : "Zamanı gelenleri gönder"}
      </button>
      <FormMessage error={state.error} />
    </form>
  );
}
