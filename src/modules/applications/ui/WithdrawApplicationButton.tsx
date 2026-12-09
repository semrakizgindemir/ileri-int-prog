"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { withdrawApplicationAction } from "../actions";

export default function WithdrawApplicationButton({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(withdrawApplicationAction, {
    confirmMessage: "Başvurunu geri çekmek istediğine emin misin? Bu işlem geri alınamaz.",
  });
  return (
    <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className="px-btn bg-surface px-3 py-1.5 text-xs text-red-700 disabled:opacity-60">
        {pending ? "Geri çekiliyor…" : "Başvuruyu geri çek"}
      </button>
      <FormMessage {...state} />
    </form>
  );
}
