"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import { TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { issueBulkCertificatesAction, issueCertificateAction, revokeCertificateAction, saveCertificateTemplateAction } from "../actions";

const btn = "btn btn-primary";

export function IssueCertificateForm({
  eventId,
  members,
}: {
  eventId: string;
  members: Array<{ userId: string; fullName: string; roleLabel: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(issueCertificateAction, { resetOnOk: true });
  if (members.length === 0) return <p className="text-muted">Etkinlikte sertifika düzenlenecek üye bulunmuyor.</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="space-y-4">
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
            ["assistant", "Yardımcı Eğitmen Teşekkür Belgesi"],
            ["jury", "Jüri Teşekkür Belgesi"],
          ]}
        />
      </div>
      <label className="flex cursor-pointer items-center gap-2.5">
        <input type="checkbox" className="check" name="skipEligibilityCheck" value="1" />
        <span>Devam ve teslim eşiği denetimini atla (özel durum)</span>
      </label>
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Üretiliyor…" : "Sertifika düzenle"}</button>
    </form>
  );
}

export function BulkIssueCertificatesForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(issueBulkCertificatesAction, {
    confirmMessage: "Seçilen gruptaki tüm uygun üyelere sertifika düzenlenecek.",
    confirmLabel: "Düzenle",
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select
        id="bulk-cert-kind"
        name="kind"
        label="Hedef grup / belge türü"
        defaultValue="participant"
        options={[
          ["participant", "Tüm uygun katılımcılar: Katılım Sertifikası"],
          ["instructor", "Tüm eğitmenler: Eğitmen Teşekkür Belgesi"],
          ["assistant", "Tüm yardımcı eğitmenler: Yardımcı Eğitmen Teşekkür Belgesi"],
          ["jury", "Tüm jüri üyeleri: Jüri Teşekkür Belgesi"],
        ]}
      />
      <label className="flex cursor-pointer items-center gap-2.5">
        <input type="checkbox" className="check" name="skipEligibilityCheck" value="1" />
        <span>Katılımcılarda devam ve teslim eşiğini atla</span>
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
    confirmMessage: "Sertifika iptal edilecek ve QR doğrulama sayfasında hemen geçersiz görünecek.",
    confirmLabel: "Belgeyi iptal et",
    danger: true,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="certificateId" value={certificateId} />
      <Field id={`rev-${certificateId}`} name="reason" label="İptal gerekçesi (en az 5 karakter)" required minLength={5} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-danger">{pending ? "İptal ediliyor…" : "Belgeyi iptal et"}</button>
    </form>
  );
}

export function CertificateTemplateForm({ eventId, template: t }: { eventId: string; template: { kind: string; title: string; body: string; signer: string } }) {
  const [state, onSubmit, pending] = useKeepForm(saveCertificateTemplateAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="kind" value={t.kind} />
      <Field id={`ct-title-${t.kind}`} name="title" label="Başlık" defaultValue={t.title} maxLength={80} required />
      <TextArea id={`ct-body-${t.kind}`} name="body" label="Metin" defaultValue={t.body} rows={4} maxLength={600} required />
      <p className="hint">{"{{ad}} ve {{etkinlik}} belge düzenlenirken doldurulur."}</p>
      <Field id={`ct-signer-${t.kind}`} name="signer" label="İmza satırı (isteğe bağlı)" defaultValue={t.signer} maxLength={120} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Şablonu kaydet"}</button>
    </form>
  );
}
