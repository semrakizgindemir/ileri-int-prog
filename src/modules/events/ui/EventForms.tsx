"use client";

import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { Select, TextArea } from "@/components/ui/FormControls";
import { createEventAction, updateEventAction, updateSettingsAction, updateThemeAction } from "../actions";

const submit = "btn btn-primary";

export function CreateEventForm({ previous }: { previous: Array<readonly [string, string]> }) {
  const [state, onSubmit, pending] = useKeepForm(createEventAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="name" name="name" label="Etkinlik adı" required />
      <Field id="slug" name="slug" label="Adres (örn. game-jam-2028)" hint="Küçük harf, rakam ve tire. Sonradan değişmez." required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Yalnız küçük harf, rakam ve tire kullan." />
      <Field id="year" name="year" type="number" label="Yıl" defaultValue={new Date().getFullYear() + 1} required />
      <Select id="copyFromId" name="copyFromId" label="Ayarları kopyala" options={[["", "Kopyalama"], ...previous]} />
      <p className="hint">Kontenjan ve kurallar, tema, vitrin, başvuru soruları ve jüri kriterleri kopyalanır; tarihler ve kişiler kopyalanmaz.</p>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Açılıyor…" : "Taslak etkinlik aç"}</button>
    </form>
  );
}

export type EventInfoValues = {
  id: string; name: string; year: number; status: string; kind: string; tagline: string; description: string; rules: string; location: string; contact: string;
  applicationDeadline: string; startsAt: string; endsAt: string;
};

export function EventInfoForm({ v }: { v: EventInfoValues }) {
  const [state, onSubmit, pending] = useKeepForm(updateEventAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={v.id} />
      <Field id="name" name="name" label="Ad" defaultValue={v.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="year" name="year" type="number" label="Yıl" defaultValue={v.year} required />
        <Select id="status" name="status" label="Durum" defaultValue={v.status} options={[["draft", "Taslak (herkese kapalı)"], ["published", "Yayında"], ["archived", "Arşivde"]]} />
      </div>
      <Field id="kind" name="kind" label="Tür (alt başlık)" defaultValue={v.kind} />
      <Field id="tagline" name="tagline" label="Kısa açıklama" defaultValue={v.tagline} />
      <TextArea id="description" name="description" label="Açıklama" defaultValue={v.description} />
      <TextArea id="rules" name="rules" label="Kurallar" defaultValue={v.rules} />
      <Field id="location" name="location" label="Konum" defaultValue={v.location} maxLength={200} />
      <Field id="contact" name="contact" label="İletişim (e-posta, telefon…)" defaultValue={v.contact} maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="applicationDeadline" name="applicationDeadline" type="datetime-local" label="Son başvuru" defaultValue={v.applicationDeadline} />
        <Field id="startsAt" name="startsAt" type="datetime-local" label="Başlangıç" defaultValue={v.startsAt} />
        <Field id="endsAt" name="endsAt" type="datetime-local" label="Bitiş" defaultValue={v.endsAt} />
      </div>
      <p className="hint">Saatler Türkiye saatidir (UTC+3).</p>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
    </form>
  );
}

export type SettingField = {
  key: string; group: string; label: string; value: number | string; isDefault: boolean;
  options?: ReadonlyArray<readonly [string, string]>;
};

export function SettingsForm({ eventId, fields }: { eventId: string; fields: SettingField[] }) {
  const [state, onSubmit, pending] = useKeepForm(updateSettingsAction);
  const groups = [...new Set(fields.map((f) => f.group))];
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      {groups.map((g) => (
        <fieldset key={g} className="border-t border-line pt-5 first-of-type:border-0 first-of-type:pt-0">
          <legend className="float-left mb-3 w-full card-title">{g}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.filter((f) => f.group === g).map((f) => {
            const label = f.label;
            return f.options ? (
              <Select key={f.key} id={`s-${f.key}`} name={f.key} label={label} defaultValue={String(f.value)} options={f.options} />
            ) : (
              <Field key={f.key} id={`s-${f.key}`} name={f.key} type="number" min={0} label={label} defaultValue={f.value} hint={f.isDefault ? "Varsayılan değer" : undefined} required />
            );
          })}
          </div>
        </fieldset>
      ))}
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Kaydediliyor…" : "Ayarları kaydet"}</button>
    </form>
  );
}

export type ThemeValues = { palette: string; font: string; homeLayout: string; heroTitle: string | null; logoUrl: string | null; coverUrl: string | null; backgroundUrl: string | null };

export function ThemeForm({ eventId, v }: { eventId: string; v: ThemeValues }) {
  const [state, onSubmit, pending] = useKeepForm(updateThemeAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select id="palette" name="palette" label="Renk paleti" defaultValue={v.palette} options={[["yagmur", "Yağmur (varsayılan)"], ["sis", "Sis"], ["sonbahar", "Sonbahar"], ["poster", "Afiş (açık)"], ["night", "Gece"], ["retro", "Retro"]]} />
        <Select id="font" name="font" label="Başlık yazı tipi" defaultValue={v.font} options={[["pixel", "Piksel"], ["block", "Blok"], ["mono", "Mono"]]} />
        <Select id="homeLayout" name="homeLayout" label="Sayfa düzeni" defaultValue={v.homeLayout} options={[["classic", "Klasik (ortalı)"], ["compact", "Kompakt (sola yaslı)"]]} />
      </div>
      <Field id="heroTitle" name="heroTitle" label="Sayfa başlığı (boşsa etkinlik adı)" defaultValue={v.heroTitle ?? ""} maxLength={80} />
      <Field id="logoUrl" name="logoUrl" type="url" label="Logo adresi (https://…)" defaultValue={v.logoUrl ?? ""} />
      <Field id="coverUrl" name="coverUrl" type="url" label="Kapak görseli adresi (https://…)" defaultValue={v.coverUrl ?? ""} />
      <Field id="backgroundUrl" name="backgroundUrl" type="url" label="Arka plan görseli adresi (https://…)" defaultValue={v.backgroundUrl ?? ""} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Kaydediliyor…" : "Temayı kaydet"}</button>
    </form>
  );
}
