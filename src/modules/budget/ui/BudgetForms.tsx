"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import {
  addBudgetLineAction,
  addInventoryAction,
  addSponsorAction,
  recordExpenseAction,
  voidExpenseAction,
} from "../actions";

const btn = "px-btn bg-band px-4 py-2 text-sm text-on-band disabled:opacity-60";
const btnSm = "px-btn bg-band px-3 py-1.5 text-xs text-on-band disabled:opacity-60";
const btnDanger = "px-btn bg-surface px-2.5 py-1 text-xs text-red-700 disabled:opacity-60";

export function AddSponsorForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addSponsorAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Field id="sp-n" name="sponsorName" label="Sponsor adı" required />
        <Select id="sp-k" name="kind" label="Katkı türü" defaultValue="cash" options={[["cash", "Nakdi"], ["in_kind", "Ayni"]]} />
        <Field id="sp-a" name="amountTl" type="number" step="0.01" min={0} defaultValue={10000} label="Tutar (TL)" required />
        <Select id="sp-s" name="status" label="Durum" defaultValue="received" options={[["promised", "Taahhüt"], ["received", "Alındı"], ["cancelled", "İptal"]]} />
      </div>
      <Field id="sp-d" name="description" label="Açıklama (opsiyonel)" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Ekleniyor…" : "Sponsor katkısı ekle"}</button>
    </form>
  );
}

export function AddBudgetLineForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addBudgetLineAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Field id="bl-cat" name="category" label="Kategori" placeholder="Örn. İkram, Baskı, Ödül" required />
        <Field id="bl-t" name="title" label="Kalem başlığı" required />
        <Select id="bl-tp" name="type" label="Tür" defaultValue="expense" options={[["expense", "Gider"], ["income", "Gelir"]]} />
        <Field id="bl-p" name="plannedTl" type="number" step="0.01" min={0} defaultValue={2500} label="Planlanan (TL)" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Ekleniyor…" : "Bütçe kalemi ekle"}</button>
    </form>
  );
}

export function RecordExpenseForm({ eventId, lines }: { eventId: string; lines: Array<{ id: string; title: string; category: string }> }) {
  const [state, onSubmit, pending] = useKeepForm(recordExpenseAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          id="ex-l"
          name="lineId"
          label="Bütçe kalemi (opsiyonel)"
          defaultValue=""
          options={[["", "Kalem seçilmedi"], ...lines.map((l) => [l.id, `${l.category} — ${l.title}`] as const)]}
        />
        <Field id="ex-a" name="amountTl" type="number" step="0.01" min={0.01} label="Tutar (TL)" required />
        <Field id="ex-d" name="description" label="Gider açıklaması" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Gider kaydet"}</button>
    </form>
  );
}

export function VoidExpenseForm({ eventId, expenseId }: { eventId: string; expenseId: string }) {
  const [state, onSubmit, pending] = useKeepForm(voidExpenseAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="expenseId" value={expenseId} />
      <input name="reason" placeholder="İptal gerekçesi (min 5 krk)" className="border border-[var(--border)] bg-surface px-2 py-1 text-xs" required />
      <button type="submit" disabled={pending} className={btnDanger}>{pending ? "İptal…" : "İptal et"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function AddInventoryForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addInventoryAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Field id="inv-n" name="name" label="Malzeme / ekipman" required />
        <Field id="inv-q" name="quantity" type="number" min={0} defaultValue={1} label="Adet" required />
        <Field id="inv-c" name="unitCostTl" type="number" step="0.01" min={0} defaultValue={0} label="Birim maliyet (TL)" required />
        <Field id="inv-o" name="owner" label="Sorumlu kişi / birim" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Ekleniyor…" : "Envantere ekle"}</button>
    </form>
  );
}
