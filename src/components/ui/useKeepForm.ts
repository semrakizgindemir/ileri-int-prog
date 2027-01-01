"use client";

import { startTransition, useActionState, useRef, type FormEvent } from "react";
import { waitMessage } from "@/lib/wait";
import { useFeedback } from "./Feedback";
import { useModal } from "./Modal";

type BaseState = { error?: string; ok?: string };

export type KeepFormOptions = {
  /** Başarılı gönderim (`state.ok`) sonrası formu otomatik temizler; hatada alanlar korunur. */
  resetOnOk?: boolean;
  /** Geri alınmaz işlemlerde gönderim öncesi onay penceresi gösterir. Metin sunucudan da gelebilir (sonucun önizlemesi); null = onaysız gönder. */
  confirmMessage?: string | ((f: FormData) => Promise<string | null>);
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
    let next: TState;
    try {
      next = await action(prev, data);
    } catch (e) {
      const error = waitMessage(e); // yazdıkları silinmesin: sınır mesajı formun içinde kalır
      if (error) return { ...prev, ok: undefined, error } as Awaited<TState>;
      throw e;
    }
    // İkisi de burada, effect'te değil: silinen satırın formu yenilemede DOM'dan kalkar, effect hiç çalışmazdı;
    // ekleme formu da geç temizlenip hemen yazılmaya başlanan ikinci kaydı silerdi.
    if (next?.ok && !next.error && options.resetOnOk) formRef.current?.reset();
    if (next?.ok && !next.error && (modal || options.toast)) {
      modal?.close();
      feedback.toast(next.ok);
    }
    return next as Awaited<TState>;
  }, {} as Awaited<TState>);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    formRef.current = form;
    const data = new FormData(form);
    if (options.confirmMessage) {
      if (!form.reportValidity()) return; // eksik alan varken onay sorma
      const message = typeof options.confirmMessage === "string" ? options.confirmMessage : await options.confirmMessage(data);
      if (message !== null && !(await feedback.confirm({ message, confirmLabel: options.confirmLabel, danger: options.danger }))) return;
    }
    startTransition(() => run(data));
  };
  return [state, onSubmit, pending] as const;
}
