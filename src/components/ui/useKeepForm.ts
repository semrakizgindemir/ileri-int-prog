"use client";

import { startTransition, useActionState, type FormEvent } from "react";

type State = { error?: string; ok?: string };

/**
 * React 19, `<form action>` sonrası formu SIFIRLAR: doğrulama hatasında kullanıcının yazdıkları silinir.
 * Bu kanca formu `onSubmit` ile gönderir; alanlar korunur, sonuç `useActionState` ile gelir.
 */
export function useKeepForm(action: (prev: State, formData: FormData) => Promise<State>) {
  const [state, run, pending] = useActionState<State, FormData>(action, {});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  };
  return [state, onSubmit, pending] as const;
}
