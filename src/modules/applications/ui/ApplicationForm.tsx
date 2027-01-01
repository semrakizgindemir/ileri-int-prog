"use client";

import { Check } from "lucide-react";
import UploadProgress from "@/components/ui/UploadProgress";
import { uploadWithProgress } from "@/lib/upload";
import { useEffect, useRef, useState } from "react";
import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { saveApplicationAction, type ApplicationFormState } from "../actions";
import { CATEGORY_LABELS, GRADE_OPTIONS } from "../labels";

export type FacultyOption = { id: string; name: string; departments: Array<{ id: string; name: string }> };
export type ApplicationValues = {
  fullName: string; studentNo: string; phone: string; facultyId: string; departmentId: string; grade: string; gpa: string; category: string;
  githubUsername: string; portfolioUrl: string; experience: string; technologies: string; motivation: string;
  answers: Record<string, string>;
};

export type RequiredFields = {
  githubUsername: boolean; portfolioUrl: boolean; experience: boolean; technologies: boolean; motivation: boolean;
};

const submit = "btn btn-primary";

export default function ApplicationForm(props: {
  eventId: string; slug: string; faculties: FacultyOption[]; initial: ApplicationValues; maxMb: number;
  transcript: { id: string; name: string } | null; editing: boolean; requiredFields: RequiredFields; questions: Array<{ id: string; label: string; required: boolean }>;
}) {
  const [state, onSubmit, pending] = useKeepForm<ApplicationFormState>(saveApplicationAction);
  const ref = useRef<HTMLFormElement>(null);
  const err = state.fields ?? {};
  const wrong = Object.keys(err).length;
  useEffect(() => { ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [state]); // ilk hatalı alana götür
  const [facultyId, setFacultyId] = useState(props.initial.facultyId);
  const [file, setFile] = useState(props.transcript);
  const [upload, setUpload] = useState<{ busy: boolean; error?: string; percent?: number }>({ busy: false });
  const departments = props.faculties.find((f) => f.id === facultyId)?.departments ?? [];
  const v = props.initial;

  // Dosya önce ayrı uçla yüklenir (sunucuda tür/içerik/boyut denetimi); forma yalnızca dönen dosya kimliği girer.
  async function onFile(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (!f) return;
    setUpload({ busy: true });
    if (f.size > props.maxMb * 1024 * 1024) { setUpload({ busy: false, error: `Dosya en fazla ${props.maxMb} MB olabilir.` }); input.value = ""; return; }
    try {
      const res = await uploadWithProgress<{ fileId?: string; name?: string }>(
        `/api/events/${encodeURIComponent(props.slug)}/transcript`, f,
        { "x-file-name": encodeURIComponent(f.name), "content-type": "application/octet-stream" },
        (percent) => setUpload({ busy: true, percent }),
      );
      const body = res.data;
      if (!res.ok || !body.fileId) { setUpload({ busy: false, error: body.error ?? "Dosya yüklenemedi." }); input.value = ""; return; }
      setFile({ id: body.fileId, name: body.name ?? f.name });
      setUpload({ busy: false });
    } catch {
      setUpload({ busy: false, error: "Bağlantı hatası; tekrar deneyin." });
    }
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className="req-form space-y-7" noValidate>
      <p className="hint">Yıldızlı alanlar zorunlu.</p>
      <input type="hidden" name="eventId" value={props.eventId} />
      <input type="hidden" name="transcriptFileId" value={file?.id ?? ""} />

      <fieldset className="space-y-4 border-b border-line pb-7">
        <legend className="mb-4 text-base font-semibold">Kişisel bilgiler</legend>
        <Field id="fullName" error={err.fullName} name="fullName" label="Ad soyad" defaultValue={v.fullName} autoComplete="name" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="studentNo" error={err.studentNo} name="studentNo" label="Öğrenci numarası" defaultValue={v.studentNo} inputMode="numeric" pattern="[0-9]{5,15}" title="Yalnız rakam yaz (5–15 hane)." required />
          <Field id="phone" error={err.phone} name="phone" label="Telefon" defaultValue={v.phone} autoComplete="tel" inputMode="tel" minLength={7} maxLength={20} pattern="[0-9+\(\) \-]+" title="Telefonu rakamla yaz. Örnek: 0555 000 00 00" required />
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-b border-line pb-7">
        <legend className="mb-4 text-base font-semibold">Öğrenim bilgileri</legend>
        <Select id="facultyId" error={err.facultyId} name="facultyId" required label="Fakülte / yüksekokul" value={facultyId} onChange={(e) => setFacultyId(e.target.value)} options={[["", "Seçin…"], ...props.faculties.map((f) => [f.id, f.name] as const)]} />
        <Select id="departmentId" error={err.departmentId} name="departmentId" required label="Bölüm" defaultValue={v.departmentId} key={facultyId} options={[["", departments.length ? "Seçin…" : "Önce fakülte seçin"], ...departments.map((d) => [d.id, d.name] as const)]} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select id="grade" error={err.grade} name="grade" required label="Sınıf" defaultValue={v.grade} options={[["", "Seçin…"], ...GRADE_OPTIONS]} />
          <Field id="gpa" error={err.gpa} name="gpa" label="Genel not ortalaması (4'lük)" defaultValue={v.gpa} inputMode="decimal" placeholder="3,25" pattern="([0-3]([.,][0-9]{1,2})?)|(4([.,]0{1,2})?)" title="0,00 ile 4,00 arasında yaz. Örnek: 3,25" required />
          <Select id="category" error={err.category} name="category" required label="Kategori" defaultValue={v.category} options={[["", "Seçin…"], ["programmer", CATEGORY_LABELS.programmer], ["designer", CATEGORY_LABELS.designer]]} />
        </div>
      </fieldset>

      <fieldset className="space-y-3 border-b border-line pb-7">
        <legend className="label-req mb-4 text-base font-semibold">Transkript</legend>
        <p id="transcript-hint" className="hint">PDF, PNG veya JPEG, en fazla {props.maxMb} MB. Yalnızca başvuruyu değerlendiren yetkililer görür.</p>
        <input id="transcript" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" aria-label="Transkript dosyası" aria-invalid={upload.error || err.transcriptFileId ? true : undefined} aria-describedby="transcript-hint transcript-status"
          required={!file} data-field="" onInvalid={(e) => { e.preventDefault(); setUpload({ busy: false, error: "Transkriptini yükle." }); if (e.currentTarget.form?.querySelector("input:invalid, textarea:invalid, select:invalid") === e.currentTarget) e.currentTarget.focus(); }}
          onChange={(e) => void onFile(e.currentTarget)} className="input" />
        <UploadProgress percent={upload.busy ? (upload.percent ?? 0) : null} />
        <p id="transcript-status" role="status" className="font-medium">
          {upload.busy ? "Yükleniyor…" : file ? <span className="inline-flex max-w-full items-center gap-2"><Check aria-hidden className="size-5 shrink-0 text-ok" /><span className="truncate">{file.name}</span></span> : "Henüz dosya yüklenmedi."}
        </p>
        {(upload.error || err.transcriptFileId) && <p role="alert" className="font-medium text-danger">{upload.error ?? err.transcriptFileId}</p>}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 text-base font-semibold">Ek bilgiler</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="githubUsername" error={err.githubUsername} name="githubUsername" label="GitHub kullanıcı adı veya adresi" defaultValue={v.githubUsername} required={props.requiredFields.githubUsername} />
          <Field id="portfolioUrl" error={err.portfolioUrl} name="portfolioUrl" type="url" label="Portfolyo (https://…)" defaultValue={v.portfolioUrl} required={props.requiredFields.portfolioUrl} />
        </div>
        <TextArea id="experience" error={err.experience} name="experience" label="Önceki oyun geliştirme deneyimi" defaultValue={v.experience} maxLength={2000} required={props.requiredFields.experience} />
        <Field id="technologies" error={err.technologies} name="technologies" label="Bildiğin teknoloji ve araçlar" defaultValue={v.technologies} maxLength={500} required={props.requiredFields.technologies} />
        <TextArea id="motivation" error={err.motivation} name="motivation" label="Katılım motivasyonu" defaultValue={v.motivation} maxLength={3000} required={props.requiredFields.motivation} />
        {props.questions.map((q) => (
          <TextArea key={q.id} id={`q_${q.id}`} error={err[`q_${q.id}`]} name={`q_${q.id}`} label={q.label} defaultValue={v.answers[q.id] ?? ""} maxLength={1000} required={q.required} />
        ))}
      </fieldset>

      <FormMessage ok={state.ok} error={wrong ? `${wrong} alan eksik ya da hatalı. Altlarında ne gerektiği yazıyor.` : state.error} />
      <button type="submit" disabled={pending || upload.busy} className={submit}>
        {pending ? "Kaydediliyor…" : props.editing ? "Başvuruyu güncelle" : "Başvuruyu gönder"}
      </button>
    </form>
  );
}
