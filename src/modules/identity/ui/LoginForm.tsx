"use client";

import { useActionState } from "react";
import FormMessage from "@/components/ui/FormMessage";
import Field from "@/components/ui/Field";
import { loginAction, type FormState } from "../actions";

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="email" name="email" type="email" label="E-posta" autoComplete="username" required autoFocus />
      <Field id="password" name="password" type="password" label="Parola" autoComplete="current-password" required />
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}
