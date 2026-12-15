"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { dispatchAnnouncementsNowAction, retryOutboxAction, runOutboxNowAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1 text-xs disabled:opacity-60";

export function RunOutboxNowButton() {
  const [state, onSubmit, pending] = useKeepForm(runOutboxNowAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <button type="submit" disabled={pending} className={btn}>{pending ? "İşleniyor…" : "Bekleyen e-postaları şimdi gönder"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function RetryOutboxButton({ outboxId }: { outboxId: string }) {
  const [state, onSubmit, pending] = useKeepForm(retryOutboxAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="outboxId" value={outboxId} />
      <button type="submit" disabled={pending} className={btnSec}>{pending ? "Alınıyor…" : "Yeniden dene"}</button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function DispatchDueAnnouncementsButton({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(dispatchAnnouncementsNowAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className={btnSec}>
        {pending ? "Dağıtılıyor…" : "Zamanı gelen planlı duyuruları dağıt"}
      </button>
      <FormMessage {...state} />
    </form>
  );
}
