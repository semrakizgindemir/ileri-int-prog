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
  updateInventoryAction,
  updateSponsorStatusAction,
  voidExpenseAction,
} from "../actions";

const btn = "btn btn-primary";
const btnDanger = "btn btn-danger";

export function AddSponsorForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addSponsorAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="sp-n" name="sponsorName" label="Sponsor adı" required />
        <Select id="sp-k" name="kind" label="Katkı türü" defaultValue="cash" options={[["cash", "Nakdi"], ["in_kind", "Ayni"]]} />
        <Field id="sp-a" name="amountTl" type="number" step="0.01" min={0} defaultValue={10000} label="Tutar (TL)" required />
        <Select id="sp-s" name="status" label="Durum" defaultValue="received" options={[["promised", "Taahhüt"], ["received", "Alındı"], ["cancelled", "İptal"]]} />
      </div>
      <Field id="sp-d" name="description" label="Açıklama (isteğe bağlı)" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Sponsor katkısı ekle"}</button>
    </form>
  );
}

export function UpdateSponsorStatusForm({ eventId, sponsorId, status }: { eventId: string; sponsorId: string; status: string }) {
  const [state, onSubmit, pending] = useKeepForm(updateSponsorStatusAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-1.5">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="sponsorId" value={sponsorId} />
      <select key={status} name="status" defaultValue={status} disabled={pending} aria-label="Katkı durumu" className="input input-sm" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        <option value="promised">Taahhüt</option>
        <option value="received">Alındı</option>
        <option value="cancelled">İptal</option>
      </select>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function AddBudgetLineForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addBudgetLineAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="bl-cat" name="category" label="Kategori" placeholder="Örn. İkram, Baskı, Ödül" required />
        <Field id="bl-t" name="title" label="Kalem başlığı" required />
        <Select id="bl-tp" name="type" label="Tür" defaultValue="expense" options={[["expense", "Gider"], ["income", "Gelir"]]} />
        <Field id="bl-p" name="plannedTl" type="number" step="0.01" min={0} defaultValue={2500} label="Planlanan (TL)" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Bütçe kalemi ekle"}</button>
    </form>
  );
}

export function RecordExpenseForm({ eventId, lines }: { eventId: string; lines: Array<{ id: string; title: string; category: string }> }) {
  const [state, onSubmit, pending] = useKeepForm(recordExpenseAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field id="ex-d" name="description" label="Gider açıklaması" required /></div>
        <Select
          id="ex-l"
          name="lineId"
          label="Bütçe kalemi (isteğe bağlı)"
          defaultValue=""
          options={[["", "Kalem seçilmedi"], ...lines.map((l) => [l.id, `${l.category} — ${l.title}`] as const)]}
        />
        <Field id="ex-a" name="amountTl" type="number" step="0.01" min={0.01} label="Tutar (TL)" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Gider kaydet"}</button>
    </form>
  );
}

export function VoidExpenseForm({ eventId, expenseId }: { eventId: string; expenseId: string }) {
  const [state, onSubmit, pending] = useKeepForm(voidExpenseAction, {
    resetOnOk: true,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="expenseId" value={expenseId} />
      <Field id={`void-${expenseId}`} name="reason" label="İptal gerekçesi (en az 5 karakter)" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btnDanger}>{pending ? "İptal ediliyor…" : "Gideri iptal et"}</button>
    </form>
  );
}

export function AddInventoryForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addInventoryAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="inv-n" name="name" label="Malzeme / ekipman" required />
        <Field id="inv-q" name="quantity" type="number" min={0} defaultValue={1} label="Adet" required />
        <Field id="inv-c" name="unitCostTl" type="number" step="0.01" min={0} defaultValue={0} label="Birim maliyet (TL)" required />
        <Field id="inv-o" name="owner" label="Sorumlu kişi / birim" required />
      </div>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Envantere ekle"}</button>
    </form>
  );
}

export function UpdateInventoryForm({
  eventId,
  itemId,
  quantity,
  owner,
}: {
  eventId: string;
  itemId: string;
  quantity: number;
  owner: string;
}) {
  const [state, onSubmit, pending] = useKeepForm(updateInventoryAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="itemId" value={itemId} />
      <Field id={`iq-${itemId}`} name="quantity" type="number" min={0} label="Adet" defaultValue={quantity} required />
      <Field id={`io-${itemId}`} name="owner" label="Sorumlu kişi / birim" defaultValue={owner} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Güncelle"}</button>
    </form>
  );
}
