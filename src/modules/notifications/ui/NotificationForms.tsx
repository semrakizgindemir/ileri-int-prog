"use client";

import { Check } from "lucide-react";
import Field from "@/components/ui/Field";
import { Checkbox, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { createAnnouncementAction, markReadAction, saveTemplateAction } from "../actions";

const btn = "btn btn-primary";

const ROLE_OPTS = [
  ["participant", "Katılımcılar"],
  ["applicant", "Başvuranlar"],
  ["instructor", "Eğitmenler"],
  ["assistant_instructor", "Yardımcı eğitmenler"],
  ["jury", "Jüri"],
  ["organizer", "Organizatörler"],
] as const;

export function MarkReadButton({ notificationId }: { notificationId: string }) {
  const [state, onSubmit, pending] = useKeepForm(markReadAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="notificationId" value={notificationId} />
      <button type="submit" disabled={pending} className="btn btn-ghost btn-sm"><Check aria-hidden />{pending ? "İşaretleniyor…" : "Okundu işaretle"}</button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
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
        <legend className="label-text">Hedef kitle</legend>
        <p className="hint">Seçim yapılmazsa tüm etkinlik üyelerine gider.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2.5">
          {ROLE_OPTS.map(([val, label]) => (
            <Checkbox key={val} id={`aud-${val}`} name="audienceRoles" value={val} label={label} />
          ))}
        </div>
      </fieldset>

      <Field id="ann-pub" name="publishAt" type="datetime-local" label="Yayın zamanı (boşsa hemen)" />
      <Checkbox id="ann-mail" name="sendEmail" value="1" label="E-posta olarak da gönder" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Gönderiliyor…" : "Duyuruyu yayınla"}</button>
    </form>
  );
}

export function EmailTemplateForm({ template: t }: { template: { key: string; subject: string; body: string; vars: string[]; required: string[] } }) {
  const [state, onSubmit, pending] = useKeepForm(saveTemplateAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="key" value={t.key} />
      <Field id={`subject-${t.key}`} name="subject" label="Konu" defaultValue={t.subject} maxLength={150} required />
      <TextArea id={`body-${t.key}`} name="body" label="Metin" rows={9} defaultValue={t.body} maxLength={4000} required />
      <p className="hint">Yer tutucular: {t.vars.map((v) => `{{${v}}}`).join(" ")}. Zorunlu: {t.required.map((v) => `{{${v}}}`).join(" ")}</p>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Şablonu kaydet"}</button>
    </form>
  );
}
