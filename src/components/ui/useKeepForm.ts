"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { useFeedback } from "./Feedback";
import { useModal } from "./Modal";

type BaseState = { error?: string; ok?: string };

export type KeepFormOptions = {
  /** Başarılı gönderim (`state.ok`) sonrası formu otomatik temizler; hatada alanlar korunur. */
  resetOnOk?: boolean;
  /** Geri alınmaz işlemlerde gönderim öncesi onay penceresi gösterir. */
  confirmMessage?: string;
  confirmLabel?: string;
  /** Onay düğmesini yıkıcı işlem (kırmızı) olarak gösterir. */
  danger?: boolean;
  /** Başarı mesajını satır içi yerine kısa bildirim olarak gösterir (tablo satırı düğmeleri). */
  toast?: boolean;
};

/**
 * React 19, `<form action>` sonrası formu SIFIRLAR: doğrulama hatasında kullanıcının yazdıkları silinir.
 * Bu kanca formu `onSubmit` ile gönderir; doğrulama hatasında alanlar korunur, istenirse başarıda sıfırlanır.
 * Form bir Modal içindeyse başarıda pencere kapanır ve sonuç bildirim olarak gösterilir.
 */
export function useKeepForm<TState extends BaseState = BaseState>(
  action: (prev: Awaited<TState>, formData: FormData) => Promise<TState>,
  options: KeepFormOptions = {},
) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const feedback = useFeedback();
  const modal = useModal();
  const [state, run, pending] = useActionState<TState, FormData>(async (prev, data) => {
    const next = await action(prev, data);
    // Burada (effect'te değil): silinen satırın formu yenilemede DOM'dan kalkar, effect hiç çalışmazdı.
    if (next?.ok && !next.error && (modal || options.toast)) {
      modal?.close();
      feedback.toast(next.ok);
    }
    return next;
  }, {} as Awaited<TState>);

  useEffect(() => {
    if (options.resetOnOk && state.ok && !state.error) {
      formRef.current?.reset();
    }
  }, [options.resetOnOk, state]);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    formRef.current = form;
    const data = new FormData(form);
    if (options.confirmMessage) {
      const ok = await feedback.confirm({ message: options.confirmMessage, confirmLabel: options.confirmLabel, danger: options.danger });
      if (!ok) return;
    }
    startTransition(() => run(data));
  };
  return [state, onSubmit, pending] as const;
}
