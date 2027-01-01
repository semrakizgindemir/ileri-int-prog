"use client";

import { Select } from "@/components/ui/FormControls";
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
      <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Açılıyor…" : "Hesap aç ve davet gönder"}</button>
    </form>
  );
}

export function ResendActivationButton({ userId }: { userId: string }) {
  const [state, onSubmit, pending] = useKeepForm(resendActivationAction, { toast: true });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} className="btn btn-sm">
        {pending ? "Gönderiliyor…" : "Aktivasyon gönder"}
      </button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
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
        <label htmlFor="email" className="label-text">Kullanıcı e-postası</label>
        <input
          id="email"
          name="email"
          type="email"
          list={suggestions.length > 0 ? listId : undefined}
          placeholder="örn. egitmen@demo.example"
          required
          className="input"
        />
        {suggestions.length > 0 && (
          <datalist id={listId}>
            {suggestions.map((u) => (
              <option key={u.email} value={u.email}>{u.fullName}</option>
            ))}
          </datalist>
        )}
      </div>
      <Select id="role" name="role" label="Rol" options={ROLE_OPTIONS} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Atanıyor…" : "Rol ata"}</button>
    </form>
  );
}
