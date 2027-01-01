"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent } from "react";
import { fieldError } from "@/lib/field-error";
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
 * Alan kurallarına (required, min…) sunucuya gitmeden bakar; hata alanın altında yazar (useFieldCheck), dönen cümle formun
 * altındaki özettir. Ortak alan bileşeni olmayan bir kutu hatalıysa altına yazacak yer yoktur, özet onun hatasını söyler.
 */
function findMistakes(form: HTMLFormElement): string | null {
  const wrong = [...form.elements].filter((el): el is HTMLInputElement => "validity" in el && !(el as HTMLInputElement).validity.valid);
  if (wrong.length === 0) return null;
  for (const el of wrong) el.closest("details")?.setAttribute("open", ""); // kapalı bölümdeki alan da görünsün
  form.checkValidity(); // her hatalı alana haber verir, ilki odaklanır
  const plain = wrong.find((el) => !("field" in el.dataset));
  if (!plain) return `${wrong.length} alan eksik ya da hatalı. Altlarında ne gerektiği yazıyor.`;
  plain.focus();
  return `${plain.getAttribute("aria-label") ?? plain.labels?.[0]?.textContent?.trim() ?? "Alan"}: ${fieldError(plain)}`;
}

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
  const [mistake, setMistake] = useState<string | null>(null);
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
    const found = findMistakes(form);
    setMistake(found);
    if (found) return;
    const data = new FormData(form);
    if (options.confirmMessage) {
      const message = typeof options.confirmMessage === "string" ? options.confirmMessage : await options.confirmMessage(data);
      if (message !== null && !(await feedback.confirm({ message, confirmLabel: options.confirmLabel, danger: options.danger }))) return;
    }
    startTransition(() => run(data));
  };
  return [mistake ? { ...state, ok: undefined, error: mistake } : state, onSubmit, pending] as const;
}
