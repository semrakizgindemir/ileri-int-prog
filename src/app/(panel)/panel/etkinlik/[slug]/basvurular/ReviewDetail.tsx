import { ChevronLeft, ChevronRight, ExternalLink, FileText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { APPLICATION_TONE, STUDENT_TONE } from "@/components/panel/labels";
import { Badge, Card, Facts, PageHeader } from "@/components/panel/ui";
import { CATEGORY_LABELS, STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { listApplicationsForReview, listCriteria } from "@/modules/selection/service";
import { EvaluationForm, ManualDecisionForm, RefreshGithubForm, StudentStatusForm } from "@/modules/selection/ui/ApplicationReviewForms";

/**
 * Aday inceleme içeriği; hem tam sayfa hem listeden açılan sağ panel bunu kullanır.
 * Yetki burada denetlenir, böylece iki giriş yolu da aynı kapıdan geçer.
 */
export default async function ReviewDetail({ slug, id, inSheet = false }: { slug: string; id: string; inSheet?: boolean }) {
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("application.review", { eventId: event.id });
  const [allApps, criteria] = await Promise.all([
    listApplicationsForReview(actor, event.id),
    listCriteria(actor, event.id),
  ]);
  const idx = allApps.findIndex((a) => a.id === id);
  if (idx < 0) notFound();
  const app = allApps[idx]!;
  const prevApp = idx > 0 ? allApps[idx - 1] : null;
  const nextApp = idx < allApps.length - 1 ? allApps[idx + 1] : null;

  const base = `/panel/etkinlik/${event.slug}/basvurular`;
  const texts = [["Teknolojiler", app.technologies], ["Deneyim", app.experience], ["Motivasyon", app.motivation]].filter((t): t is [string, string] => !!t[1])
    .concat(app.answers.map((a): [string, string] => [a.label, a.value]));

  return (
    <>
      <PageHeader
        back={inSheet ? undefined : { href: base, label: "Başvuru listesi" }}
        title={app.fullName}
        badge={<Badge tone={APPLICATION_TONE[app.status]}>{STATUS_LABELS[app.status]}</Badge>}
        actions={
          <>
            <span className="hint mr-1">{idx + 1} / {allApps.length}</span>
            {prevApp && <Link href={`${base}/${prevApp.id}`} replace={inSheet} scroll={!inSheet} className="btn btn-icon" aria-label={`Önceki aday: ${prevApp.fullName}`} title={prevApp.fullName}><ChevronLeft aria-hidden /></Link>}
            {nextApp && <Link href={`${base}/${nextApp.id}`} replace={inSheet} scroll={!inSheet} className="btn btn-icon" aria-label={`Sonraki aday: ${nextApp.fullName}`} title={nextApp.fullName}><ChevronRight aria-hidden /></Link>}
          </>
        }
      />

      <div className={`grid items-start gap-6 ${inSheet ? "" : "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"}`}>
        <div className="space-y-6">
          <Card
            title="Aday bilgileri"
            actions={
              <>
                <a href={`/api/files/${app.transcriptFileId}`} className="btn btn-sm"><FileText aria-hidden />Transkripti indir</a>
                {app.portfolioUrl && <a href={app.portfolioUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm"><ExternalLink aria-hidden />Portfolyo</a>}
              </>
            }
          >
            <Facts items={[
              ["Öğrenci no", app.studentNo], ["Kategori", CATEGORY_LABELS[app.category as keyof typeof CATEGORY_LABELS] ?? app.category],
              ["Fakülte", app.facultyName], ["Bölüm", app.departmentName],
              ["Sınıf", app.grade === 0 ? "Hazırlık" : `${app.grade}. sınıf`], ["GNO", app.gpa],
              ["E-posta", app.email], ["Telefon", app.phone],
            ]} />
            {texts.length > 0 && (
              <dl className="mt-5 space-y-4 border-t border-line pt-5">
                {texts.map(([k, v]) => <div key={k}><dt className="hint">{k}</dt><dd className="mt-0.5 whitespace-pre-line">{v}</dd></div>)}
              </dl>
            )}
          </Card>

          {app.githubUsername && (
            <Card title="GitHub profili" description={`@${app.githubUsername}`} actions={<RefreshGithubForm eventId={event.id} applicationId={app.id} />}>
              {!app.github ? <p className="text-muted">Henüz sorgulanmadı.</p> : app.github.status !== "ok" ? (
                <p className="text-muted">GitHub bilgisi alınamadı ({app.github.status}): {app.github.errorMessage}</p>
              ) : (
                <Facts cols={3} items={[
                  ["GitHub puanı", app.github.computedScore], ["Açık depo", app.github.publicRepos ?? 0], ["Son 12 ay aktif depo", app.github.followers ?? 0],
                  ["README oranı", `%${app.github.totalStars ?? 0}`], ["Diller", app.github.topLanguages?.join(", ") || "—"],
                ]} />
              )}
            </Card>
          )}

          {app.evaluations.length > 0 && (
            <Card title="Değerlendirici puanları" flush>
              <ul className="divide-y divide-line">
                {app.evaluations.map((ev) => (
                  <li key={ev.evaluatorUserId} className="flex justify-between gap-4 px-5 py-3">
                    <div className="min-w-0"><div className="font-medium">{ev.evaluatorName}</div>{ev.privateNote && <p className="text-muted">{ev.privateNote}</p>}</div>
                    <span className="font-medium tabular-nums">{ev.totalScore.toFixed(1)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Toplam puan" actions={<span className="text-xl font-semibold tabular-nums">{app.score.finalScore.toFixed(2)}</span>}>
            {app.hasPreviousRejection
              ? <p className="text-muted">Önceki etkinlikte ret aldığı için +{app.score.prevRejectedBonus} öncelik puanı eklendi.</p>
              : <p className="text-muted">Değerlendirici puanları, GitHub puanı ve sınıf önceliğinden hesaplanır.</p>}
          </Card>
          <Card title="Transkript inceleme" actions={<Badge tone={STUDENT_TONE[app.studentStatus]}>{STUDENT_STATUS_LABELS[app.studentStatus]}</Badge>}>
            <StudentStatusForm eventId={event.id} applicationId={app.id} current={app.studentStatus} />
          </Card>
          <Card title="Benim puanım" description="Diğer değerlendiricilerden bağımsız kaydedilir.">
            <EvaluationForm eventId={event.id} applicationId={app.id} criteria={criteria}
              initialScores={app.myEvaluation?.scores ?? {}} initialNote={app.myEvaluation?.privateNote ?? ""} />
          </Card>
          <Card title="Elle karar" description="Otomatik sıralamayı geçersiz kılar, gerekçe zorunludur.">
            <ManualDecisionForm eventId={event.id} applicationId={app.id}
              currentDecision={app.decision?.decision ?? "accepted"}
              currentRank={app.decision?.rankOrder ? String(app.decision.rankOrder) : ""}
              currentReason={app.decision?.reason ?? ""} />
          </Card>
        </div>
      </div>
    </>
  );
}
