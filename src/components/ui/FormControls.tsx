import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/** Hata metni alanın altında durur ve ekran okuyucuya bağlanır. */
const invalid = (id: string | undefined, error?: string) => (error ? { "aria-invalid": true as const, "aria-describedby": `${id}-err` } : {});
const Err = ({ id, error }: { id?: string; error?: string }) => (error ? <p id={`${id}-err`} className="mt-1.5 text-danger">{error}</p> : null);

export function TextArea({ label, id, error, ...props }: { label: string; error?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <textarea id={id} rows={4} className="input" {...invalid(id, error)} {...props} />
      <Err id={id} error={error} />
    </div>
  );
}

export function Select({ label, id, options, error, ...props }: { label: string; error?: string; options: ReadonlyArray<readonly [string, string]> } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div>
      <label htmlFor={id} className="label-text">{label}</label>
      <select id={id} className="input" {...invalid(id, error)} {...props}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <Err id={id} error={error} />
    </div>
  );
}

export function Checkbox({ label, id, ...props }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label htmlFor={id} className="flex w-fit cursor-pointer items-center gap-2.5">
      <input id={id} type="checkbox" className="check" {...props} />
      <span>{label}</span>
    </label>
  );
}
