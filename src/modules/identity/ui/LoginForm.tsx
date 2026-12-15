"use client";

import { useActionState } from "react";
import Field from "@/components/ui/Field";
import { loginAction, type FormState } from "../actions";

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="email" name="email" type="email" label="E-posta" autoComplete="username" required autoFocus />
      <Field id="password" name="password" type="password" label="Parola" autoComplete="current-password" required />
      {state.error && (
        <p role="alert" className="border-[3px] border-danger bg-danger-bg px-3 py-2 text-sm font-medium text-danger">{state.error}</p>
      )}
      <button type="submit" disabled={pending} className="px-btn w-full justify-center bg-accent px-6 py-3 text-lg text-on-accent disabled:opacity-60">
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}
