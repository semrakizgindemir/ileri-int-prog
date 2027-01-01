"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { expireAndPromoteAction, issueOffersForAcceptedAction, respondToOfferAction } from "../actions";

const btn = "btn btn-primary";
const secBtn = "btn";

export function OrganizerAdmissionActions({ eventId, uninvitedAcceptedCount }: { eventId: string; uninvitedAcceptedCount: number }) {
  const [issState, onIssue, issPending] = useKeepForm(issueOffersForAcceptedAction, {
    toast: true, confirmMessage: `${uninvitedAcceptedCount} asil adaya katılım daveti e-postayla gidecek.`, confirmLabel: "Davetleri gönder",
  });
  const [expState, onExpire, expPending] = useKeepForm(expireAndPromoteAction, {
    toast: true, confirmMessage: "Süresi dolan davetler kapanacak, boşalan yerlere sıradaki yedekler çağrılacak ve onlara e-posta gidecek.", confirmLabel: "Yedekleri çağır",
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <form onSubmit={onExpire}>
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={expPending} className={secBtn}>
            {expPending ? "İşleniyor…" : "Yedekten çağır"}
          </button>
        </form>
        <form onSubmit={onIssue}>
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={issPending || uninvitedAcceptedCount === 0} className={btn}>
            {issPending ? "Gönderiliyor…" : `Asillere davet gönder (${uninvitedAcceptedCount})`}
          </button>
        </form>
      </div>
      {uninvitedAcceptedCount === 0 && <p className="hint">Davet bekleyen asil aday yok.</p>}
      <FormMessage error={issState.error} />
      <FormMessage error={expState.error} />
    </div>
  );
}

export function OfferResponseForm({ eventId }: { eventId: string }) {
  const [okState, onOk, okPending] = useKeepForm(respondToOfferAction);
  const [noState, onNo, noPending] = useKeepForm(respondToOfferAction, {
    confirmMessage: "Daveti reddedersen yerin yedek listedeki adaya geçer.",
    confirmLabel: "Daveti reddet",
    danger: true,
  });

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
