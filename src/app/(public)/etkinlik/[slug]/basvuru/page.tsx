import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTR } from "@/lib/datetime";
import { getMyOffer } from "@/modules/admissions/service";
import { OfferResponseForm } from "@/modules/admissions/ui/AdmissionControls";
import { getFormOptions, getMyApplication, getRequiredFields, getTranscriptLimitBytes } from "@/modules/applications/service";
import { STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import ApplicationForm from "@/modules/applications/ui/ApplicationForm";
import WithdrawApplicationButton from "@/modules/applications/ui/WithdrawApplicationButton";
import { getApplicationWindow, getEventBySlug } from "@/modules/events/service";
import { requireUser } from "@/modules/identity/context";
import { getStudentEligibility } from "@/modules/identity/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Başvuru — BAUNTEK Game Jam", robots: { index: false, follow: false } };
const longDate = { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" } as const;
const WHY: Record<string, string> = {
  email_unverified: "Başvuru için e-posta adresini etkinleştirme bağlantısıyla doğrulamış olman gerekir.",
  domain: "Başvuru yalnızca BAÜN e-posta adresleriyle yapılabilir.",
  inactive: "Hesabın pasif durumda.",
};

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { actor } = await requireUser(`/etkinlik/${slug}/basvuru`);
  const event = await getEventBySlug(slug);
  if (!event || event.status === "draft") notFound(); // taslak başvuruya kapalı ve görünmez
  const [eligibility, win, mine, offer] = await Promise.all([
    getStudentEligibility(actor.userId),
    getApplicationWindow(event.id),
    getMyApplication(actor, event.id),
    getMyOffer(actor, event.id),
  ]);

  const head = (
    <>
      <Link href={`/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="mb-2 mt-4 font-pixel text-3xl font-bold">Başvuru</h1>
    </>
  );

  if (!eligibility.eligible && !mine) {
    return <main className="mx-auto max-w-3xl px-4 py-10">{head}<p role="alert" className="px-card p-6">{WHY[eligibility.reason] ?? "Başvuru yapamazsın."}</p></main>;
  }

  const [faculties, limit, requiredFields] = await Promise.all([getFormOptions(), getTranscriptLimitBytes(event.id), getRequiredFields(event.id)]);
  const initial = {
    fullName: mine?.fullName ?? (eligibility.eligible ? eligibility.fullName : ""), studentNo: mine?.studentNo ?? "", phone: mine?.phone ?? "",
    facultyId: mine?.facultyId ?? "", departmentId: mine?.departmentId ?? "", grade: mine ? String(mine.grade) : "", gpa: mine ? mine.gpa.replace(".", ",") : "",
    category: mine?.category ?? "", githubUsername: mine?.githubUsername ?? "", portfolioUrl: mine?.portfolioUrl ?? "",
    experience: mine?.experience ?? "", technologies: mine?.technologies ?? "", motivation: mine?.motivation ?? "",
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      {head}
      {win.closesAt && <p className="mb-6 font-mono text-sm text-muted">Son başvuru: {formatDateTR(win.closesAt, longDate)}</p>}

      {offer && (
        <section className="px-card mb-8 p-6" aria-labelledby="davet">
          <h2 id="davet" className="mb-2 text-xl font-bold">Katılım daveti</h2>
          {offer.status === "pending" && (
            <>
              <p className="text-sm">Etkinliğe kabul edildin! Son onay tarihi: <strong>{formatDateTR(offer.expiresAt, longDate)}</strong></p>
              <OfferResponseForm eventId={event.id} />
            </>
          )}
          {offer.status === "confirmed" && <p className="text-sm font-bold">Katılımın onaylandı. <Link href={`/panel/etkinlik/${event.slug}`} className="underline">Etkinlik paneline git →</Link></p>}
          {offer.status === "declined" && <p className="text-sm text-muted">Katılım davetini reddettin.</p>}
          {offer.status === "expired" && <p className="text-sm text-muted">Katılım onay süren doldu.</p>}
        </section>
      )}

      {mine && (
        <section className="px-card mb-8 p-6" aria-labelledby="durum">
          <h2 id="durum" className="mb-3 text-xl font-bold">Başvuru durumun</h2>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div><dt className="font-mono text-xs text-muted">SONUÇ</dt><dd className="mt-1 font-bold">{STATUS_LABELS[mine.status] ?? mine.status}</dd></div>
            <div><dt className="font-mono text-xs text-muted">ÖĞRENCİ DURUMU</dt><dd className="mt-1 font-bold">{STUDENT_STATUS_LABELS[mine.studentStatus] ?? mine.studentStatus}</dd></div>
            <div><dt className="font-mono text-xs text-muted">SON GÜNCELLEME</dt><dd className="mt-1 font-bold">{formatDateTR(mine.updatedAt, longDate)}</dd></div>
          </dl>
          {mine.status === "submitted" && <WithdrawApplicationButton eventId={event.id} />}
        </section>
      )}

      {!win.open && (
        <p role="status" className="px-card p-6">
          {mine ? "Başvuru süresi sona erdi; başvurun artık güncellenemez." : win.reason === "not_started" && win.opensAt ? `Başvurular ${formatDateTR(win.opensAt, longDate)} tarihinde açılacak.` : win.reason === "closed" ? "Başvuru süresi sona erdi." : "Bu etkinlik şu anda başvuruya açık değil."}
        </p>
      )}

      {win.open && eligibility.eligible && (!mine || mine.status === "submitted") && (
        <section className="px-card p-6">
          <ApplicationForm eventId={event.id} slug={event.slug} faculties={faculties} initial={initial} maxMb={Math.floor(limit / 1024 / 1024)} editing={!!mine}
            requiredFields={requiredFields} transcript={mine ? { id: mine.transcriptFileId, name: "Yüklenen transkript" } : null} />
        </section>
      )}
    </main>
  );
}
