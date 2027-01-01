"use client";

import { ChevronRight, Trash2 } from "lucide-react";
import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { createDepartmentAction, createFacultyAction, deleteDepartmentAction, deleteFacultyAction } from "../actions";
import type { FacultyOption } from "./ApplicationForm";

const btn = "btn btn-primary";

function DeleteBtn({ action, field, id, name }: { action: typeof deleteFacultyAction; field: string; id: string; name: string }) {
  const [state, onSubmit, pending] = useKeepForm(action, { confirmMessage: `“${name}” silinecek.`, confirmLabel: "Sil", danger: true, toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name={field} value={id} />
      {state.error && <span role="alert" className="text-[0.9375rem] text-danger">{state.error}</span>}
      <button type="submit" disabled={pending} className="btn btn-ghost btn-icon btn-sm" aria-label={`${name} sil`}><Trash2 aria-hidden /></button>
    </form>
  );
}

export function NewFacultyForm() {
  const [state, onSubmit, pending] = useKeepForm(createFacultyAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="fac-name" name="name" label="Fakülte / yüksekokul adı" required />
      <Field id="fac-order" name="sortOrder" type="number" min={0} defaultValue={0} label="Listedeki sırası" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Fakülte ekle"}</button>
    </form>
  );
}

export function NewDepartmentForm({ faculties }: { faculties: FacultyOption[] }) {
  const [state, onSubmit, pending] = useKeepForm(createDepartmentAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Select id="dep-fac" name="facultyId" label="Fakülte" options={[["", "Seçin…"], ...faculties.map((f) => [f.id, f.name] as const)]} />
      <Field id="dep-name" name="name" label="Bölüm adı" required />
      <Field id="dep-order" name="sortOrder" type="number" min={0} defaultValue={0} label="Listedeki sırası" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Bölüm ekle"}</button>
    </form>
  );
}

export default function CatalogList({ faculties }: { faculties: FacultyOption[] }) {
  return (
    <div className="border-y border-line divide-y divide-line">
      {faculties.map((f) => (
        <details key={f.id} className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 py-3 hover:bg-surface-2/50 [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
            <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
            <span className="hint">{f.departments.length} bölüm</span>
          </summary>
          <div className="bg-surface-2/30 py-3 pl-12">
            <ul className="divide-y divide-line">
              {f.departments.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span>{d.name}</span>
                  <DeleteBtn action={deleteDepartmentAction} field="departmentId" id={d.id} name={d.name} />
                </li>
              ))}
            </ul>
            {f.departments.length === 0 && (
              <div className="flex items-center justify-between gap-2 text-muted">Bölüm yok. <DeleteBtn action={deleteFacultyAction} field="facultyId" id={f.id} name={f.name} /></div>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
