import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const box = "w-full border-[3px] border-[var(--border)] bg-surface px-3 py-2.5 text-base outline-offset-2 focus-visible:border-accent";

export function TextArea({ label, id, ...props }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <textarea id={id} rows={4} className={box} {...props} />
    </div>
  );
}

export function Select({ label, id, options, ...props }: { label: string; options: ReadonlyArray<readonly [string, string]> } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <select id={id} className={box} {...props}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

export function Checkbox({ label, id, ...props }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
      <input id={id} type="checkbox" className="h-5 w-5 accent-[var(--accent)]" {...props} />
      {label}
    </label>
  );
}
