"use client";

import { useState, type FocusEvent, type FormEvent } from "react";
import { fieldError } from "@/lib/field-error";

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

// Uyarı çıkınca alttaki düğme kayar; tam o sırada basılıysa tıklama boşa gider. Basma bitene kadar beklenir.
let pressed = false;
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", () => { pressed = true; }, true);
  for (const name of ["pointerup", "pointercancel"]) document.addEventListener(name, () => { pressed = false; }, true);
}
const whenReleased = (run: () => void) => { if (pressed) document.addEventListener("pointerup", () => setTimeout(run, 0), { once: true }); else run(); };

/**
 * Alan hatasını alanın altında gösterir. Yanlış yazılan alan, içinden çıkınca; boş bırakılan alan, gönderince söylenir.
 * Düzeltilince uyarı hemen kalkar. Kurallar (required, min, pattern…) tarayıcınındır; asıl denetim yine sunucudadır.
 */
export function useFieldCheck(serverError?: string) {
  const [own, setOwn] = useState<string | null>(null);
  return {
    error: own ?? serverError,
    recheck: (el: Control) => { if (own) setOwn(fieldError(el)); },
    events: {
      onBlur: (e: FocusEvent<Control>) => { const el = e.currentTarget; if (el.value !== "" || el.validity.badInput) whenReleased(() => setOwn(fieldError(el))); },
      // Gönderirken geçersiz her alana haber gelir: tarayıcının balonu açılmasın, odak ilk hatalı alana gitsin.
      onInvalid: (e: FormEvent<Control>) => {
        e.preventDefault();
        const el = e.currentTarget;
        setOwn(fieldError(el));
        if (el.form?.querySelector("input:invalid, textarea:invalid, select:invalid") === el) el.focus();
      },
    },
  };
}
