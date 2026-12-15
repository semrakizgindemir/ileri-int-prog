"use client";

import Field from "@/components/ui/Field";
import { TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { saveCreativeInputAction } from "../actions";

const btn = "px-btn bg-accent px-5 py-2.5 text-sm text-on-accent disabled:opacity-60";

export default function CreativeForm(props: {
  eventId: string; conceptCount: number; colorCount: number;
  initial: { concepts: string[]; colors: string[]; sentence: string } | null;
}) {
  const [state, onSubmit, pending] = useKeepForm(saveCreativeInputAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={props.eventId} />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: props.conceptCount }).map((_, i) => (
          <Field key={i} id={`concept-${i}`} name="concepts" label={`Kavram ${i + 1}`} defaultValue={props.initial?.concepts[i] ?? ""} required />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: props.colorCount }).map((_, i) => (
          <Field key={i} id={`color-${i}`} name="colors" type="color" label={`Renk ${i + 1}`} defaultValue={props.initial?.colors[i] ?? "#e11d48"} required />
        ))}
      </div>
      <TextArea id="sentence" name="sentence" label="İlham cümlesi" defaultValue={props.initial?.sentence ?? ""} maxLength={500} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Yaratıcı girdiyi kaydet"}</button>
    </form>
  );
}
