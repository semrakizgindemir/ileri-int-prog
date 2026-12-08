import type { InputHTMLAttributes } from "react";

/** Etiketli form alanı: hata mesajı `aria-describedby` ile bağlanır, geçersizse `aria-invalid`. */
export default function Field({ label, error, id, ...props }: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const errId = error ? `${id}-err` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={errId}
        className="w-full border-[3px] border-[var(--border)] bg-surface px-3 py-2.5 text-base outline-offset-2 focus-visible:border-accent"
        {...props}
      />
      {error && <p id={errId} className="mt-1 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
