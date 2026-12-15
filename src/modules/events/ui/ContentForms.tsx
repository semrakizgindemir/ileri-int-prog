"use client";

import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { Checkbox, TextArea } from "@/components/ui/FormControls";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { createShowcaseAction, deleteShowcaseAction, updateShowcaseAction, updateStagesAction } from "../actions";
import { SHOWCASE_LABELS, STAGE_LABELS } from "../labels";

const submit = "px-btn bg-accent px-5 py-2.5 text-on-accent disabled:opacity-60";

export type StageValues = { kind: keyof typeof STAGE_LABELS; startsAt: string; endsAt: string; isVisible: boolean };

export function StagesForm({ eventId, stages }: { eventId: string; stages: StageValues[] }) {
  const [state, onSubmit, pending] = useKeepForm(updateStagesAction);
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      {stages.map((s) => (
        <fieldset key={s.kind} className="space-y-3 border-b border-[var(--line)] pb-5 last:border-0">
          <legend className="mb-2 font-pixel text-lg font-bold">{STAGE_LABELS[s.kind]}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${s.kind}_startsAt`} name={`${s.kind}_startsAt`} type="datetime-local" label="Başlangıç" defaultValue={s.startsAt} />
            <Field id={`${s.kind}_endsAt`} name={`${s.kind}_endsAt`} type="datetime-local" label="Bitiş" defaultValue={s.endsAt} />
          </div>
          <Checkbox id={`${s.kind}_isVisible`} name={`${s.kind}_isVisible`} label="Herkese açık sayfada göster" defaultChecked={s.isVisible} />
        </fieldset>
      ))}
      <p className="text-sm text-muted">Saatler Türkiye saatidir (UTC+3). Tarihi boş aşama herkese açık sayfada görünmez.</p>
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
        <Checkbox id={`${k}-vis`} name="isVisible" label="Herkese açık" defaultChecked={v?.isVisible ?? true} />
      </div>
    </>
  );
}

export function NewShowcaseForm({ eventId, kind }: { eventId: string; kind: keyof typeof SHOWCASE_LABELS }) {
  const [state, onSubmit, pending] = useKeepForm(createShowcaseAction);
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
    <details className="border-[3px] border-[var(--border)] bg-surface">
      <summary className="cursor-pointer px-4 py-3 font-semibold">
        {v.title} {!v.isVisible && <span className="ml-2 font-mono text-xs text-muted">(gizli)</span>}
      </summary>
      <div className="space-y-4 border-t-[3px] border-[var(--border)] p-4">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <input type="hidden" name="itemId" value={v.id} />
          <ItemFields kind={v.kind} v={v} />
          <FormMessage {...state} />
          <button type="submit" disabled={pending} className={submit}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
        </form>
        <form action={deleteShowcaseAction}>
          <input type="hidden" name="itemId" value={v.id} />
          <button type="submit" className="px-btn bg-surface px-4 py-2 text-sm">Sil</button>
        </form>
      </div>
    </details>
  );
}
