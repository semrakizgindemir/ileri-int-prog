"use client";

import { useActionState, useState } from "react";
import FormMessage from "@/components/ui/FormMessage";
import Field from "@/components/ui/Field";
import { loginAction, type FormState } from "../actions";

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  const [email, setEmail] = useState(""); // React gönderim sonrası formu sıfırlar; yazılan adres kalsın
  return (
    <form action={action} className="space-y-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="email" name="email" type="email" label="E-posta" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field id="password" name="password" type="password" label="Parola" autoComplete="current-password" required />
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}
