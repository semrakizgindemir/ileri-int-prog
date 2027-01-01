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
  addMealAction,
  addTaskAction,
  loanEquipmentAction,
  returnEquipmentAction,
  setTaskStatusAction,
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
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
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

export function AddTaskForm({ eventId, organizers }: { eventId: string; organizers: Array<{ id: string; name: string }> }) {
  const [state, onSubmit, pending] = useKeepForm(addTaskAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="task-title" name="title" label="Görev" maxLength={200} required />
      <Select id="task-who" name="assigneeId" label="Sorumlu" options={[["", "Atanmadı"], ...organizers.map((o) => [o.id, o.name] as const)]} />
      <Field id="task-due" name="dueAt" type="datetime-local" label="Son tarih (isteğe bağlı)" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Ekleniyor…" : "Görev ekle"}</button>
    </form>
  );
}

export function TaskStatusForm({ eventId, taskId, status, title }: { eventId: string; taskId: string; status: string; title: string }) {
  const [state, onSubmit, pending] = useKeepForm(setTaskStatusAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="taskId" value={taskId} />
      <label className="sr-only" htmlFor={`ts-${taskId}`}>{title} durumu</label>
      <select key={status} id={`ts-${taskId}`} name="status" defaultValue={status} disabled={pending} className="input" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        <option value="todo">Bekliyor</option><option value="doing">Sürüyor</option><option value="done">Bitti</option>
      </select>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function LoanForm({ eventId, items, teams }: { eventId: string; items: Array<{ id: string; name: string }>; teams: Array<{ id: string; name: string }> }) {
  const [state, onSubmit, pending] = useKeepForm(loanEquipmentAction, { resetOnOk: true });
  if (!items.length || !teams.length) return <p className="text-muted">Önce envantere malzeme ekleyip takımları oluşturun.</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="loan-item" name="itemId" label="Malzeme" options={items.map((i) => [i.id, i.name] as const)} />
      <Select id="loan-team" name="teamId" label="Takım" options={teams.map((t) => [t.id, t.name] as const)} />
      <Field id="loan-qty" name="quantity" type="number" min={1} label="Adet" defaultValue={1} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Kaydediliyor…" : "Teslim et"}</button>
    </form>
  );
}

export function ReturnButton({ eventId, loanId, label }: { eventId: string; loanId: string; label: string }) {
  const [state, onSubmit, pending] = useKeepForm(returnEquipmentAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="loanId" value={loanId} />
      <button type="submit" disabled={pending} className="btn btn-sm">İade al<span className="sr-only">: {label}</span></button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function AddMealForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(addMealAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="meal-title" name="title" label="Öğün" placeholder="Öğle yemeği" maxLength={100} required />
      <Field id="meal-at" name="servedAt" type="datetime-local" label="Zaman" required />
      <Field id="meal-count" name="headcount" type="number" min={0} label="Kişi sayısı" defaultValue={0} required />
      <Field id="meal-menu" name="menu" label="Menü / not" maxLength={500} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Ekleniyor…" : "Öğün ekle"}</button>
    </form>
  );
}
