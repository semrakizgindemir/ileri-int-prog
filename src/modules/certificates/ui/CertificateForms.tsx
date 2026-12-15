"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { issueBulkCertificatesAction, issueCertificateAction, revokeCertificateAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnDanger = "px-btn bg-surface px-3 py-1 text-xs text-danger disabled:opacity-60";

export function IssueCertificateForm({
  eventId,
  members,
}: {
  eventId: string;
  members: Array<{ userId: string; fullName: string; roleLabel: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(issueCertificateAction, { resetOnOk: true });
  if (members.length === 0) return <p className="text-sm text-muted">Etkinlikte sertifika düzenlenecek üye bulunmuyor.</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select id="cert-user" name="userId" label="Kişi" options={members.map((m) => [m.userId, `${m.fullName} (${m.roleLabel})`] as const)} />
        <Select
          id="cert-kind"
          name="kind"
          label="Belge türü"
          defaultValue="participant"
          options={[
            ["participant", "Katılım Sertifikası"],
            ["winner", "Başarı ve Ödül Sertifikası"],
            ["instructor", "Eğitmen Teşekkür Belgesi"],
            ["jury", "Jüri Teşekkür Belgesi"],
          ]}
        />
      </div>
      <label className="inline-flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="skipEligibilityCheck" value="1" />
        <span>Katılım/teslim otomatik eşik kontrolünü atla (özel durum onayı)</span>
      </label>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Üretiliyor…" : "Sertifika düzenle"}</button>
    </form>
  );
}

export function BulkIssueCertificatesForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(issueBulkCertificatesAction, {
    confirmMessage: "Seçilen gruptaki tüm uygun üyelere toplu sertifika düzenlenecek. Devam edilsin mi?",
  });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select
        id="bulk-cert-kind"
        name="kind"
        label="Hedef grup / belge türü"
        defaultValue="participant"
        options={[
          ["participant", "Tüm uygun katılımcılar — Katılım Sertifikası"],
          ["instructor", "Tüm eğitmen ve yardımcılar — Eğitmen Teşekkür Belgesi"],
          ["jury", "Tüm jüri üyeleri — Jüri Teşekkür Belgesi"],
        ]}
      />
      <label className="inline-flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="skipEligibilityCheck" value="1" />
        <span>Katılımcılarda devam/teslim eşiğini atla</span>
      </label>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>
        {pending ? "Toplu düzenleniyor…" : "Toplu sertifika düzenle"}
      </button>
    </form>
  );
}

export function RevokeCertificateForm({ eventId, certificateId }: { eventId: string; certificateId: string }) {
  const [state, onSubmit, pending] = useKeepForm(revokeCertificateAction, {
    resetOnOk: true,
    confirmMessage: "Bu sertifika iptal edilecek ve QR doğrulama sayfasında ANINDA GEÇERSİZ görünecek. Devam edilsin mi?",
  });
  return (
    <form onSubmit={onSubmit} className="mt-2 flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="certificateId" value={certificateId} />
      <div className="min-w-[200px] flex-1">
        <Field id={`rev-${certificateId}`} name="reason" label="İptal gerekçesi (en az 5 karakter)" required />
      </div>
      <button type="submit" disabled={pending} className={btnDanger}>{pending ? "İptal ediliyor…" : "Belgeyi iptal et"}</button>
      <FormMessage {...state} />
    </form>
  );
}
