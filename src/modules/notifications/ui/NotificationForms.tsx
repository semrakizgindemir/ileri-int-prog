"use client";

import Field from "@/components/ui/Field";
import { TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { createAnnouncementAction, markReadAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1 text-xs disabled:opacity-60";

const ROLE_OPTS = [
  ["participant", "Katılımcılar"],
  ["instructor", "Eğitmenler"],
  ["assistant_instructor", "Yardımcı eğitmenler"],
  ["jury", "Jüri"],
  ["organizer", "Organizatörler"],
] as const;

export function MarkReadButton({ notificationId }: { notificationId: string }) {
  const [state, onSubmit, pending] = useKeepForm(markReadAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="notificationId" value={notificationId} />
      <button type="submit" disabled={pending} className={btnSec}>{pending ? "İşaretleniyor…" : "Okundu işaretle"}</button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function CreateAnnouncementForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(createAnnouncementAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="ann-title" name="title" label="Duyuru başlığı" required />
      <TextArea id="ann-body" name="body" label="Duyuru metni" rows={4} required />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Hedef kitle (hiçbiri seçilmezse tüm etkinlik üyelerine gider)</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {ROLE_OPTS.map(([val, label]) => (
            <label key={val} className="inline-flex items-center gap-2">
              <input type="checkbox" name="audienceRoles" value={val} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2 items-end">
        <Field id="ann-pub" name="publishAt" type="datetime-local" label="Planlı yayın zamanı (boş = hemen)" />
        <label className="inline-flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="sendEmail" value="1" />
          <span>E-posta kuyruğuna da ekle</span>
        </label>
      </div>

      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Gönderiliyor…" : "Duyuruyu yayınla / planla"}</button>
    </form>
  );
}
