"use client";

import { useActionState } from "react";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { requestResetAction, type FormState } from "../actions";

export default function RequestResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestResetAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <Field id="email" name="email" type="email" label="E-posta" autoComplete="username" required autoFocus />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn w-full justify-center bg-accent px-6 py-3 text-lg text-on-accent disabled:opacity-60">
        {pending ? "Gönderiliyor…" : "Bağlantı gönder"}
      </button>
    </form>
  );
}
