"use client";

import { useState } from "react";
import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { saveApplicationAction } from "../actions";
import { CATEGORY_LABELS, GRADE_OPTIONS } from "../labels";

export type FacultyOption = { id: string; name: string; departments: Array<{ id: string; name: string }> };
export type ApplicationValues = {
  fullName: string; studentNo: string; phone: string; facultyId: string; departmentId: string; grade: string; gpa: string; category: string;
  githubUsername: string; portfolioUrl: string; experience: string; technologies: string; motivation: string;
};

export type RequiredFields = {
  githubUsername: boolean; portfolioUrl: boolean; experience: boolean; technologies: boolean; motivation: boolean;
};

const submit = "px-btn bg-accent px-6 py-3 text-lg text-on-accent disabled:opacity-60";

export default function ApplicationForm(props: {
  eventId: string; slug: string; faculties: FacultyOption[]; initial: ApplicationValues; maxMb: number;
  transcript: { id: string; name: string } | null; editing: boolean; requiredFields: RequiredFields;
}) {
  const [state, onSubmit, pending] = useKeepForm(saveApplicationAction);
  const [facultyId, setFacultyId] = useState(props.initial.facultyId);
  const [file, setFile] = useState(props.transcript);
  const [upload, setUpload] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const departments = props.faculties.find((f) => f.id === facultyId)?.departments ?? [];
  const v = props.initial;

  // Dosya önce ayrı uçla yüklenir (sunucuda tür/içerik/boyut denetimi); forma yalnızca dönen dosya kimliği girer.
  async function onFile(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (!f) return;
    setUpload({ busy: true });
    if (f.size > props.maxMb * 1024 * 1024) { setUpload({ busy: false, error: `Dosya en fazla ${props.maxMb} MB olabilir.` }); input.value = ""; return; }
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(props.slug)}/transcript`, { method: "POST", body: f, headers: { "x-file-name": encodeURIComponent(f.name), "content-type": "application/octet-stream" } });
      const body = (await res.json()) as { fileId?: string; name?: string; error?: string };
      if (!res.ok || !body.fileId) { setUpload({ busy: false, error: body.error ?? "Dosya yüklenemedi." }); input.value = ""; return; }
      setFile({ id: body.fileId, name: body.name ?? f.name });
      setUpload({ busy: false });
    } catch {
      setUpload({ busy: false, error: "Bağlantı hatası; tekrar deneyin." });
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8" noValidate>
      <input type="hidden" name="eventId" value={props.eventId} />
      <input type="hidden" name="transcriptFileId" value={file?.id ?? ""} />

      <fieldset className="space-y-4">
        <legend className="mb-2 font-pixel text-xl font-bold">Kişisel bilgiler</legend>
        <Field id="fullName" name="fullName" label="Ad soyad" defaultValue={v.fullName} autoComplete="name" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="studentNo" name="studentNo" label="Öğrenci numarası" defaultValue={v.studentNo} inputMode="numeric" required />
          <Field id="phone" name="phone" label="Telefon" defaultValue={v.phone} autoComplete="tel" inputMode="tel" required />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 font-pixel text-xl font-bold">Öğrenim bilgileri</legend>
        <Select id="facultyId" name="facultyId" label="Fakülte / yüksekokul" value={facultyId} onChange={(e) => setFacultyId(e.target.value)} options={[["", "Seçin…"], ...props.faculties.map((f) => [f.id, f.name] as const)]} />
        <Select id="departmentId" name="departmentId" label="Bölüm" defaultValue={v.departmentId} key={facultyId} options={[["", departments.length ? "Seçin…" : "Önce fakülte seçin"], ...departments.map((d) => [d.id, d.name] as const)]} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select id="grade" name="grade" label="Sınıf" defaultValue={v.grade} options={[["", "Seçin…"], ...GRADE_OPTIONS]} />
          <Field id="gpa" name="gpa" label="Genel not ortalaması (4'lük)" defaultValue={v.gpa} inputMode="decimal" placeholder="3,25" required />
          <Select id="category" name="category" label="Kategori" defaultValue={v.category} options={[["", "Seçin…"], ["programmer", CATEGORY_LABELS.programmer], ["designer", CATEGORY_LABELS.designer]]} />
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-2 font-pixel text-xl font-bold">Transkript</legend>
        <p className="text-sm text-muted">PDF, PNG veya JPEG; en fazla {props.maxMb} MB. Yalnızca başvuruyu değerlendiren yetkililer görür.</p>
        <input id="transcript" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" aria-describedby="transcript-status"
          onChange={(e) => void onFile(e.currentTarget)} className="block w-full border-[3px] border-[var(--border)] bg-surface p-2" />
        <p id="transcript-status" role="status" className="text-sm font-medium">
          {upload.busy ? "Yükleniyor…" : file ? `✓ ${file.name}` : "Henüz dosya yüklenmedi."}
        </p>
        {upload.error && <p role="alert" className="border-[3px] border-danger bg-danger-bg px-3 py-2 text-sm font-medium text-danger">{upload.error}</p>}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 font-pixel text-xl font-bold">Ek bilgiler</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="githubUsername" name="githubUsername" label={`GitHub kullanıcı adı veya adresi${props.requiredFields.githubUsername ? " *" : ""}`} defaultValue={v.githubUsername} required={props.requiredFields.githubUsername} />
          <Field id="portfolioUrl" name="portfolioUrl" type="url" label={`Portfolyo (https://…)${props.requiredFields.portfolioUrl ? " *" : ""}`} defaultValue={v.portfolioUrl} required={props.requiredFields.portfolioUrl} />
        </div>
        <TextArea id="experience" name="experience" label={`Önceki oyun geliştirme deneyimi${props.requiredFields.experience ? " *" : ""}`} defaultValue={v.experience} maxLength={2000} required={props.requiredFields.experience} />
        <Field id="technologies" name="technologies" label={`Bildiğin teknoloji ve araçlar${props.requiredFields.technologies ? " *" : ""}`} defaultValue={v.technologies} maxLength={500} required={props.requiredFields.technologies} />
        <TextArea id="motivation" name="motivation" label={`Katılım motivasyonu${props.requiredFields.motivation ? " *" : ""}`} defaultValue={v.motivation} maxLength={3000} required={props.requiredFields.motivation} />
      </fieldset>

      <FormMessage {...state} />
      <button type="submit" disabled={pending || upload.busy} className={submit}>
        {pending ? "Kaydediliyor…" : props.editing ? "Başvuruyu güncelle" : "Başvuruyu gönder"}
      </button>
    </form>
  );
}
