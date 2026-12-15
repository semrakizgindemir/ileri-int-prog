"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { createDepartmentAction, createFacultyAction, deleteDepartmentAction, deleteFacultyAction } from "../actions";
import type { FacultyOption } from "./ApplicationForm";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const delBtn = "px-btn bg-surface px-2.5 py-1 text-xs disabled:opacity-60";

function DeleteBtn({ action, field, id, label }: { action: typeof deleteFacultyAction; field: string; id: string; label: string }) {
  const [state, onSubmit, pending] = useKeepForm(action);
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name={field} value={id} />
      <button type="submit" disabled={pending} className={delBtn}>{pending ? "…" : label}</button>
      {state.error && <span role="alert" className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export default function CatalogManager({ faculties }: { faculties: FacultyOption[] }) {
  const [facState, onFac, facPending] = useKeepForm(createFacultyAction);
  const [depState, onDep, depPending] = useKeepForm(createDepartmentAction);

  return (
    <div className="space-y-8">
      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Yeni fakülte / yüksekokul</h2>
        <form onSubmit={onFac} className="space-y-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2"><Field id="fac-name" name="name" label="Ad" required /></div>
            <Field id="fac-order" name="sortOrder" type="number" min={0} defaultValue={0} label="Sıra" />
          </div>
          <FormMessage {...facState} />
          <button type="submit" disabled={facPending} className={btn}>{facPending ? "Ekleniyor…" : "Fakülte ekle"}</button>
        </form>
      </section>

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Yeni bölüm</h2>
        <form onSubmit={onDep} className="space-y-3" noValidate>
          <Select id="dep-fac" name="facultyId" label="Fakülte" options={[["", "Seçin…"], ...faculties.map((f) => [f.id, f.name] as const)]} />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2"><Field id="dep-name" name="name" label="Bölüm adı" required /></div>
            <Field id="dep-order" name="sortOrder" type="number" min={0} defaultValue={0} label="Sıra" />
          </div>
          <FormMessage {...depState} />
          <button type="submit" disabled={depPending} className={btn}>{depPending ? "Ekleniyor…" : "Bölüm ekle"}</button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Mevcut fakülte ve bölümler</h2>
        {faculties.length === 0 ? (
          <p className="px-card p-6 text-muted">Henüz fakülte tanımlanmamış.</p>
        ) : (
          faculties.map((f) => (
            <div key={f.id} className="px-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <h3 className="font-bold">{f.name}</h3>
                <DeleteBtn action={deleteFacultyAction} field="facultyId" id={f.id} label="Fakülteyi sil" />
              </div>
              {f.departments.length === 0 ? (
                <p className="mt-2 text-sm text-muted">Bölüm yok.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {f.departments.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2 text-sm">
                      <span>{d.name}</span>
                      <DeleteBtn action={deleteDepartmentAction} field="departmentId" id={d.id} label="Sil" />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
