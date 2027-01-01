"use client";

import { useState, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { describe, FieldError } from "./Field";
import { useFieldCheck } from "./useFieldCheck";

/** Sınıra yaklaşınca kaç karakter kaldığı yazar. */
export function TextArea({ label, id, error: serverError, onChange, ...props }: { label: string; error?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { error, recheck, events } = useFieldCheck(serverError);
  const [length, setLength] = useState(0);
  const limit = props.maxLength;
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <textarea id={id} rows={4} className="input" {...describe(id, error)} {...events} {...props} onChange={(e) => { setLength(e.currentTarget.value.length); recheck(e.currentTarget); onChange?.(e); }} />
      {limit && length >= limit * 0.8 && <p aria-live="polite" className="mt-1 text-right tabular-nums hint">{limit - length} karakter kaldı</p>}
      <FieldError id={id}>{error}</FieldError>
    </div>
  );
}

export function Select({ label, id, options, error: serverError, onChange, ...props }: { label: string; error?: string; options: ReadonlyArray<readonly [string, string]> } & SelectHTMLAttributes<HTMLSelectElement>) {
  const { error, recheck, events } = useFieldCheck(serverError);
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <select id={id} className="input" {...describe(id, error)} {...events} {...props} onChange={(e) => { recheck(e.currentTarget); onChange?.(e); }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <FieldError id={id}>{error}</FieldError>
    </div>
  );
}

export function Checkbox({ label, id, ...props }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label htmlFor={id} className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
      <input id={id} type="checkbox" className="check" {...props} />
      <span>{label}</span>
    </label>
  );
}
