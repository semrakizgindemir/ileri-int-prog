"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { expireAndPromoteAction, issueOffersForAcceptedAction, respondToOfferAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const secBtn = "px-btn bg-surface px-4 py-2 text-sm disabled:opacity-60";

export function OrganizerAdmissionActions({ eventId, uninvitedAcceptedCount }: { eventId: string; uninvitedAcceptedCount: number }) {
  const [issState, onIssue, issPending] = useKeepForm(issueOffersForAcceptedAction);
  const [expState, onExpire, expPending] = useKeepForm(expireAndPromoteAction);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <form onSubmit={onIssue}>
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={issPending} className={btn}>
            {issPending ? "Gönderiliyor…" : `Asillere davet gönder (${uninvitedAcceptedCount})`}
          </button>
        </form>
        <form onSubmit={onExpire}>
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={expPending} className={secBtn}>
            {expPending ? "İşleniyor…" : "Süresi dolanları kapat ve yedekten çağır"}
          </button>
        </form>
      </div>
      <FormMessage {...issState} />
      <FormMessage {...expState} />
    </div>
  );
}

export function OfferResponseForm({ eventId }: { eventId: string }) {
  const [okState, onOk, okPending] = useKeepForm(respondToOfferAction);
  const [noState, onNo, noPending] = useKeepForm(respondToOfferAction);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-3">
        <form onSubmit={onOk}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="decision" value="confirm" />
          <button type="submit" disabled={okPending || noPending} className={btn}>
            {okPending ? "Onaylanıyor…" : "Katılımı onayla"}
          </button>
        </form>
        <form onSubmit={onNo}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="decision" value="decline" />
          <button type="submit" disabled={okPending || noPending} className={secBtn}>
            {noPending ? "İşleniyor…" : "Daveti reddet"}
          </button>
        </form>
      </div>
      <FormMessage {...okState} />
      <FormMessage {...noState} />
    </div>
  );
}
