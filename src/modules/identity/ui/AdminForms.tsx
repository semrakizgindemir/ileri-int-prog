"use client";

import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { ROLE_OPTIONS } from "../roles";
import { assignMemberAction, createUserAction, resendActivationAction } from "../actions";

export function CreateUserForm() {
  const [state, onSubmit, pending] = useKeepForm(createUserAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="fullName" name="fullName" label="Ad soyad" required />
      <Field id="email" name="email" type="email" label="E-posta" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-accent px-5 py-2.5 text-on-accent disabled:opacity-60">{pending ? "Açılıyor…" : "Hesap aç ve davet gönder"}</button>
    </form>
  );
}

export function ResendActivationButton({ userId }: { userId: string }) {
  const [state, onSubmit, pending] = useKeepForm(resendActivationAction);
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} className="px-btn bg-surface px-2.5 py-1 text-xs disabled:opacity-60">
        {pending ? "Gönderiliyor…" : "Aktivasyon gönder"}
      </button>
      {state.ok && <span className="text-xs text-ok">✓</span>}
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function AssignMemberForm({
  eventId,
  suggestions = [],
}: {
  eventId: string;
  suggestions?: Array<{ email: string; fullName: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(assignMemberAction, { resetOnOk: true });
  const listId = `assign-users-${eventId}`;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Kullanıcı e-postası</label>
        <input
          id="email"
          name="email"
          type="email"
          list={suggestions.length > 0 ? listId : undefined}
          placeholder="örn. egitmen@demo.example"
          required
          className="w-full border-[3px] border-[var(--border)] bg-surface px-3 py-2.5 text-base outline-offset-2 focus-visible:border-accent"
        />
        {suggestions.length > 0 && (
          <datalist id={listId}>
            {suggestions.map((u) => (
              <option key={u.email} value={u.email}>{u.fullName}</option>
            ))}
          </datalist>
        )}
      </div>
      <label className="block text-sm font-medium" htmlFor="role">Rol
        <select id="role" name="role" className="mt-1 block w-full border-[3px] border-[var(--border)] bg-surface px-3 py-2">
          {ROLE_OPTIONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="px-btn bg-accent px-5 py-2.5 text-on-accent disabled:opacity-60">{pending ? "Atanıyor…" : "Rol ata"}</button>
    </form>
  );
}
