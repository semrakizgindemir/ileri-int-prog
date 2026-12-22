"use client";

import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { registerAction } from "../actions";

export default function RegisterForm() {
  const [state, onSubmit, pending] = useKeepForm(registerAction);
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field id="fullName" name="fullName" label="Ad soyad" autoComplete="name" required autoFocus />
      <Field id="email" name="email" type="email" label="BAÜN e-posta adresi" autoComplete="username" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Gönderiliyor…" : "Kayıt ol"}
      </button>
    </form>
  );
}
