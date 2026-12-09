"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";

type BaseState = { error?: string; ok?: string };

export type KeepFormOptions = {
  /** Başarılı gönderim (`state.ok`) sonrası formu otomatik temizler; hatada alanlar korunur. */
  resetOnOk?: boolean;
  /** Geri alınmaz işlemlerde gönderim öncesi tarayıcı onay penceresi gösterir. */
  confirmMessage?: string;
};

/**
 * React 19, `<form action>` sonrası formu SIFIRLAR: doğrulama hatasında kullanıcının yazdıkları silinir.
 * Bu kanca formu `onSubmit` ile gönderir; doğrulama hatasında alanlar korunur, istenirse başarıda sıfırlanır.
 */
export function useKeepForm<TState extends BaseState = BaseState>(
  action: (prev: Awaited<TState>, formData: FormData) => Promise<TState>,
  options: KeepFormOptions = {},
) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [state, run, pending] = useActionState<TState, FormData>(action, {} as Awaited<TState>);

  useEffect(() => {
    if (options.resetOnOk && state.ok && !state.error) {
      formRef.current?.reset();
    }
  }, [options.resetOnOk, state]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (options.confirmMessage && !window.confirm(options.confirmMessage)) return;
    formRef.current = e.currentTarget;
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  };
  return [state, onSubmit, pending] as const;
}
