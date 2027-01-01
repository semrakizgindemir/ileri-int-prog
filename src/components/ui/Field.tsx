"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { useFieldCheck } from "./useFieldCheck";

/** Alanın altındaki hata yeri. Her zaman sayfada durur ki ekran okuyucu sonradan gelen hatayı da okusun. */
export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  return <div aria-live="polite">{children && <p id={`${id}-err`} className="mt-1 font-medium text-danger">{children}</p>}</div>;
}
/** Hata ve ipucu alana bağlanır: ekran okuyucu alanla birlikte okur. */
export const describe = (id: string | undefined, error?: string, hint?: string) => ({
  "data-field": "",
  "aria-invalid": error ? (true as const) : undefined,
  "aria-describedby": [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
});

/** Etiketli form alanı. */
export default function Field({ label, error: serverError, hint, id, onChange, ...props }: { label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const { error, recheck, events } = useFieldCheck(serverError);
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <input id={id} className="input" {...describe(id, error, hint)} {...events} {...props} onChange={(e) => { recheck(e.currentTarget); onChange?.(e); }} />
      {hint && <p id={`${id}-hint`} className="mt-1 hint">{hint}</p>}
      <FieldError id={id}>{error}</FieldError>
    </div>
  );
}
