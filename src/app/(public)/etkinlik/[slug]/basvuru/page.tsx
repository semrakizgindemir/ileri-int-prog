import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { APPLICATION_TONE, STUDENT_TONE } from "@/components/panel/labels";
import { Badge, Card, Facts, PageHeader } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { getMyOffer } from "@/modules/admissions/service";
import { OfferResponseForm } from "@/modules/admissions/ui/AdmissionControls";
import { getFormOptions, getMyApplication, getRequiredFields, getTranscriptLimitBytes, listQuestions } from "@/modules/applications/service";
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
    <PageHeader
      back={{ href: `/${event.status === "archived" ? "arsiv" : "etkinlik"}/${event.slug}`, label: event.name }}
      title="Başvuru"
      description={win.closesAt ? `Son başvuru: ${formatDateTR(win.closesAt, longDate)}` : undefined}
    />
  );

  if (!eligibility.eligible && !mine) {
    return <>{head}<p role="alert" className="notice notice-danger">{WHY[eligibility.reason] ?? "Başvuru yapamazsın."}</p></>;
  }

  const [faculties, limit, requiredFields, questions] = await Promise.all([getFormOptions(), getTranscriptLimitBytes(event.id), getRequiredFields(event.id), listQuestions(event.id)]);
  const initial = {
    fullName: mine?.fullName ?? (eligibility.eligible ? eligibility.fullName : ""), studentNo: mine?.studentNo ?? "", phone: mine?.phone ?? "",
    facultyId: mine?.facultyId ?? "", departmentId: mine?.departmentId ?? "", grade: mine ? String(mine.grade) : "", gpa: mine ? mine.gpa.replace(".", ",") : "",
    category: mine?.category ?? "", githubUsername: mine?.githubUsername ?? "", portfolioUrl: mine?.portfolioUrl ?? "",
    experience: mine?.experience ?? "", technologies: mine?.technologies ?? "", motivation: mine?.motivation ?? "",
    answers: Object.fromEntries((mine?.answers ?? []).map((a) => [a.id, a.value])),
  };

  return (
    <>
      {head}

      {offer && (
        <Card id="davet" title="Katılım daveti">
          {offer.status === "pending" && (
            <>
              <p>Etkinliğe kabul edildin. Son onay tarihi: <strong className="font-semibold">{formatDateTR(offer.expiresAt, longDate)}</strong></p>
              <OfferResponseForm eventId={event.id} />
            </>
          )}
          {offer.status === "confirmed" && <p className="flex flex-wrap items-center justify-between gap-3">Katılımın onaylandı. <Link href={`/panel/etkinlik/${event.slug}`} className="btn btn-primary btn-sm">Etkinlik paneline git</Link></p>}
          {offer.status === "declined" && <p className="text-muted">Katılım davetini reddettin.</p>}
          {offer.status === "expired" && <p className="text-muted">Katılım onay süren doldu.</p>}
        </Card>
      )}

      {mine && (
        <Card id="durum" title="Başvuru durumun">
          <Facts cols={3} items={[
            ["Sonuç", <Badge key="s" tone={APPLICATION_TONE[mine.status]}>{STATUS_LABELS[mine.status] ?? mine.status}</Badge>],
            ["Öğrenci doğrulama", <Badge key="o" tone={STUDENT_TONE[mine.studentStatus]}>{STUDENT_STATUS_LABELS[mine.studentStatus] ?? mine.studentStatus}</Badge>],
            ["Son güncelleme", formatDateTR(mine.updatedAt, longDate)],
          ]} />
          {mine.status === "submitted" && <WithdrawApplicationButton eventId={event.id} />}
        </Card>
      )}

      {!win.open && (
        <p role="status" className="notice">
          {mine ? "Başvuru süresi sona erdi. Başvurun artık güncellenemez." : win.reason === "not_started" && win.opensAt ? `Başvurular ${formatDateTR(win.opensAt, longDate)} tarihinde açılacak.` : win.reason === "closed" ? "Başvuru süresi sona erdi." : "Bu etkinlik şu anda başvuruya açık değil."}
        </p>
      )}

      {win.open && eligibility.eligible && (!mine || mine.status === "submitted") && (
        <Card title={mine ? "Başvurunu güncelle" : "Başvuru formu"}>
          <ApplicationForm eventId={event.id} slug={event.slug} faculties={faculties} initial={initial} maxMb={Math.floor(limit / 1024 / 1024)} editing={!!mine}
            requiredFields={requiredFields} questions={questions} transcript={mine ? { id: mine.transcriptFileId, name: "Yüklenen transkript" } : null} />
        </Card>
      )}
    </>
  );
}
