import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function TextArea({ label, id, ...props }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <textarea id={id} rows={4} className="input" {...props} />
    </div>
  );
}

export function Select({ label, id, options, ...props }: { label: string; options: ReadonlyArray<readonly [string, string]> } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <select id={id} className="input" {...props}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

export function Checkbox({ label, id, ...props }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label htmlFor={id} className="flex w-fit cursor-pointer items-center gap-2.5 text-sm">
      <input id={id} type="checkbox" className="check" {...props} />
      <span>{label}</span>
    </label>
  );
}
