import type { InputHTMLAttributes } from "react";

/** Etiketli form alanı: hata ve ipucu `aria-describedby` ile bağlanır, geçersizse `aria-invalid`. */
export default function Field({ label, error, hint, id, ...props }: { label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const errId = error ? `${id}-err` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errId, hintId].filter(Boolean).join(" ") || undefined}
        className="input"
        {...props}
      />
      {hint && <p id={hintId} className="mt-1 hint">{hint}</p>}
      {error && <p id={errId} className="mt-1 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
