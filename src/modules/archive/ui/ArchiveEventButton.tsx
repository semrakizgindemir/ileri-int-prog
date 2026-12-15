"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { archiveEventAction } from "../actions";

export default function ArchiveEventButton({ eventId, status }: { eventId: string; status: string }) {
  const [state, onSubmit, pending] = useKeepForm(archiveEventAction, {
    confirmMessage: "Bu etkinlik kalıcı arşive alınacak ve o anki tema sürümü dondurulacak. Bu işlem geri alınamaz. Devam edilsin mi?",
  });
  if (status === "archived") {
    return <p className="text-sm font-bold">Bu etkinlik arşivde — tema sürümü kalıcı olarak sabitlendi.</p>;
  }
  if (status === "draft") {
    return <p className="text-sm text-muted">Taslak etkinlik arşivlenemez; önce yayınlayın.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="eventId" value={eventId} />
      <p className="text-sm text-muted">
        Arşivleme geri alınmaz: etkinlik kalıcı arşive geçer ve o anki tema sürümü dondurulur.
      </p>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60">
        {pending ? "Arşivleniyor…" : "Etkinliği kalıcı arşive al"}
      </button>
    </form>
  );
}
