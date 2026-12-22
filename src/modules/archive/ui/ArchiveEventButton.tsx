"use client";

import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { archiveEventAction } from "../actions";

export default function ArchiveEventButton({ eventId, status }: { eventId: string; status: string }) {
  const [state, onSubmit, pending] = useKeepForm(archiveEventAction, {
    confirmMessage: "Etkinlik kalıcı arşive alınacak ve tema sürümü dondurulacak. Bu işlem geri alınamaz.",
    confirmLabel: "Arşive al",
    danger: true,
  });
  if (status === "archived") {
    return <p className="text-muted">Bu etkinlik arşivde. Tema sürümü kalıcı olarak sabitlendi.</p>;
  }
  if (status === "draft") {
    return <p className="text-muted">Taslak etkinlik arşivlenemez, önce yayınlayın.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="eventId" value={eventId} />
      <p className="text-muted">
        Etkinlik salt okunur olur ve o anki tema sürümü dondurulur. Bu işlem geri alınamaz.
      </p>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-danger">
        {pending ? "Arşivleniyor…" : "Etkinliği kalıcı arşive al"}
      </button>
    </form>
  );
}
