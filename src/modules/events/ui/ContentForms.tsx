"use client";

import { ChevronDown } from "lucide-react";
import ActionForm from "@/components/ui/ActionForm";
import ConfirmButton from "@/components/ui/ConfirmButton";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { Checkbox, TextArea } from "@/components/ui/FormControls";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { createShowcaseAction, deleteShowcaseAction, updateShowcaseAction, updateStagesAction } from "../actions";
import { SHOWCASE_LABELS, STAGE_LABELS } from "../labels";

const submit = "btn btn-primary";

export type StageValues = { kind: keyof typeof STAGE_LABELS; startsAt: string; endsAt: string; isVisible: boolean };

export function StagesForm({ eventId, stages }: { eventId: string; stages: StageValues[] }) {
  const [state, onSubmit, pending] = useKeepForm(updateStagesAction);
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      {stages.map((s) => (
        <fieldset key={s.kind} className="grid items-end gap-x-6 gap-y-3 border-b border-line pb-5 lg:grid-cols-[1fr_auto]">
          <legend className="mb-3 card-title">{STAGE_LABELS[s.kind]}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${s.kind}_startsAt`} name={`${s.kind}_startsAt`} type="datetime-local" label="Başlangıç" defaultValue={s.startsAt} />
            <Field id={`${s.kind}_endsAt`} name={`${s.kind}_endsAt`} type="datetime-local" label="Bitiş" defaultValue={s.endsAt} />
          </div>
          <Checkbox id={`${s.kind}_isVisible`} name={`${s.kind}_isVisible`} label="Sitede göster" defaultChecked={s.isVisible} />
        </fieldset>
      ))}
      <p className="hint">Saatler Türkiye saatidir (UTC+3). Tarihi boş aşama herkese açık sayfada görünmez.</p>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Kaydediliyor…" : "Aşamaları kaydet"}</button>
    </form>
  );
}

export type ShowcaseValues = { id: string; kind: keyof typeof SHOWCASE_LABELS; title: string; body: string; url: string; imageUrl: string; sortOrder: number; isVisible: boolean };

function ItemFields({ kind, v }: { kind: keyof typeof SHOWCASE_LABELS; v?: ShowcaseValues }) {
  const L = SHOWCASE_LABELS[kind];
  const k = v?.id ?? `new-${kind}`;
  return (
    <>
      <Field id={`${k}-title`} name="title" label={L.title} defaultValue={v?.title ?? ""} maxLength={200} required />
      <TextArea id={`${k}-body`} name="body" label={L.body} defaultValue={v?.body ?? ""} maxLength={3000} rows={3} />
      {kind !== "faq" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${k}-url`} name="url" type="url" label="Bağlantı (https://…)" defaultValue={v?.url ?? ""} />
          <Field id={`${k}-img`} name="imageUrl" type="url" label="Görsel/logo (https://…)" defaultValue={v?.imageUrl ?? ""} />
        </div>
      )}
      <div className="flex flex-wrap items-end gap-6">
        <div className="w-28"><Field id={`${k}-sort`} name="sortOrder" type="number" min={0} max={1000} label="Sıra" defaultValue={v?.sortOrder ?? 0} /></div>
        <div className="pb-2.5"><Checkbox id={`${k}-vis`} name="isVisible" label="Herkese açık" defaultChecked={v?.isVisible ?? true} /></div>
      </div>
    </>
  );
}

export function NewShowcaseForm({ eventId, kind }: { eventId: string; kind: keyof typeof SHOWCASE_LABELS }) {
  const [state, onSubmit, pending] = useKeepForm(createShowcaseAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="kind" value={kind} />
      <ItemFields kind={kind} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Ekleniyor…" : "Ekle"}</button>
    </form>
  );
}

export function ShowcaseItemEditor({ v }: { v: ShowcaseValues }) {
  const [state, onSubmit, pending] = useKeepForm(updateShowcaseAction);
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-3 font-medium hover:bg-surface-2/50 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 truncate">{v.title}</span>
        {!v.isVisible && <span className="badge plain">Gizli</span>}
        <ChevronDown aria-hidden className="size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 bg-surface-2/30 py-4">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <input type="hidden" name="itemId" value={v.id} />
          <ItemFields kind={v.kind} v={v} />
          <FormMessage {...state} />
          <button type="submit" disabled={pending} className={submit}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
        </form>
        <ActionForm action={deleteShowcaseAction}>
          <input type="hidden" name="itemId" value={v.id} />
          <ConfirmButton message={`“${v.title}” silinecek.`} confirmLabel="Sil">Kaydı sil</ConfirmButton>
        </ActionForm>
      </div>
    </details>
  );
}
