"use client";

import { useActionState } from "react";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { activateAction, resetPasswordAction, type FormState } from "../actions";

export default function SetPasswordForm({ token, purpose, next }: { token: string; purpose: "activation" | "password_reset"; next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(purpose === "activation" ? activateAction : resetPasswordAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="password" name="password" type="password" label="Yeni parola (en az 10 karakter)" autoComplete="new-password" minLength={10} required autoFocus />
      <Field id="confirm" name="confirm" type="password" label="Yeni parola (tekrar)" autoComplete="new-password" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Kaydediliyor…" : purpose === "activation" ? "Hesabı etkinleştir" : "Parolayı kaydet"}
      </button>
    </form>
  );
}
