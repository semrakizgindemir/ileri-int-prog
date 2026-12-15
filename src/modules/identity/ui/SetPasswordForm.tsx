"use client";

import { useActionState } from "react";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { activateAction, resetPasswordAction, type FormState } from "../actions";

export default function SetPasswordForm({ token, purpose }: { token: string; purpose: "activation" | "password_reset" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(purpose === "activation" ? activateAction : resetPasswordAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      <Field id="password" name="password" type="password" label="Yeni parola (en az 10 karakter)" autoComplete="new-password" minLength={10} required autoFocus />
      <Field id="confirm" name="confirm" type="password" label="Yeni parola (tekrar)" autoComplete="new-password" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn w-full justify-center bg-accent px-6 py-3 text-lg text-on-accent disabled:opacity-60">
        {pending ? "Kaydediliyor…" : purpose === "activation" ? "Hesabı etkinleştir" : "Parolayı kaydet"}
      </button>
    </form>
  );
}
