"use client";

import { useActionState } from "react";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { ROLE_OPTIONS } from "../roles";
import { assignMemberAction, createUserAction, type FormState } from "../actions";

export function CreateUserForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createUserAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="fullName" name="fullName" label="Ad soyad" required />
      <Field id="email" name="email" type="email" label="E-posta" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-band px-5 py-2.5 text-on-band disabled:opacity-60">{pending ? "Açılıyor…" : "Hesap aç ve davet gönder"}</button>
    </form>
  );
}


export function AssignMemberForm({ eventId }: { eventId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(assignMemberAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="email" name="email" type="email" label="Kullanıcı e-postası" required />
      <label className="block text-sm font-medium" htmlFor="role">Rol
        <select id="role" name="role" className="mt-1 block w-full border-[3px] border-ink bg-surface px-3 py-2">
          {ROLE_OPTIONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-band px-5 py-2.5 text-on-band disabled:opacity-60">{pending ? "Atanıyor…" : "Rol ata"}</button>
    </form>
  );
}
