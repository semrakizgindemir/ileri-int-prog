"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { withdrawApplicationAction } from "../actions";

export default function WithdrawApplicationButton({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(withdrawApplicationAction, {
    confirmMessage: "Başvurun geri çekilecek. Bu işlem geri alınamaz.",
    confirmLabel: "Başvuruyu geri çek",
    danger: true,
  });
  return (
    <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm">
        {pending ? "Geri çekiliyor…" : "Başvuruyu geri çek"}
      </button>
      <FormMessage {...state} />
    </form>
  );
}
