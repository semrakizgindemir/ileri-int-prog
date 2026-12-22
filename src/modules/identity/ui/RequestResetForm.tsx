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
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Gönderiliyor…" : "Bağlantı gönder"}
      </button>
    </form>
  );
}
