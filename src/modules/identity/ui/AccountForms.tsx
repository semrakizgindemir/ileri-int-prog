"use client";

import { useActionState } from "react";
import { useKeepForm } from "@/components/ui/useKeepForm";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { changePasswordAction, updateProfileAction, type FormState } from "../actions";

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, onSubmit, pending] = useKeepForm(updateProfileAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="fullName" name="fullName" label="Ad soyad" defaultValue={fullName} autoComplete="name" required />
      <Field id="phone" name="phone" label="Telefon (isteğe bağlı)" defaultValue={phone} autoComplete="tel" inputMode="tel" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-accent px-5 py-2.5 text-on-accent disabled:opacity-60">{pending ? "Kaydediliyor…" : "Kaydet"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="current" name="current" type="password" label="Mevcut parola" autoComplete="current-password" required />
      <Field id="newpw" name="password" type="password" label="Yeni parola (en az 10 karakter)" autoComplete="new-password" minLength={10} required />
      <Field id="confirm" name="confirm" type="password" label="Yeni parola (tekrar)" autoComplete="new-password" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-accent px-5 py-2.5 text-on-accent disabled:opacity-60">{pending ? "Kaydediliyor…" : "Parolayı değiştir"}</button>
    </form>
  );
}
