import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { CATEGORY_LABELS, STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listApplicationsForReview, listCriteria } from "@/modules/selection/service";
import { EvaluationForm, ManualDecisionForm, RefreshGithubForm, StudentStatusForm } from "@/modules/selection/ui/ApplicationReviewForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Başvuru inceleme — BAUNTEK Game Jam" };

export default async function ApplicationReviewPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("application.review", { eventId: event.id });
  const [allApps, criteria, unreadCount] = await Promise.all([
    listApplicationsForReview(actor, event.id),
    listCriteria(actor, event.id),
    countUnreadNotifications(actor),
  ]);
  const idx = allApps.findIndex((a) => a.id === id);
  if (idx < 0) notFound();
  const app = allApps[idx]!;
  const prevApp = idx > 0 ? allApps[idx - 1] : null;
  const nextApp = idx < allApps.length - 1 ? allApps[idx + 1] : null;

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="basvurular" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/panel/etkinlik/${event.slug}/basvurular`} className="text-sm font-medium underline underline-offset-4">← Başvuru listesi ({idx + 1}/{allApps.length})</Link>
          <h1 className="mt-2 font-pixel text-3xl font-bold">{app.fullName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {prevApp && (
            <Link href={`/panel/etkinlik/${event.slug}/basvurular/${prevApp.id}`} className="px-btn bg-surface px-3 py-1.5 text-xs">
              ← {prevApp.fullName.split(" ")[0]}
            </Link>
          )}
          {nextApp && (
            <Link href={`/panel/etkinlik/${event.slug}/basvurular/${nextApp.id}`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">
              {nextApp.fullName.split(" ")[0]} →
            </Link>
          )}
        </div>
      </div>

      <section className="px-card p-6 space-y-3 text-sm">
        <div className="grid gap-3 sm:grid-cols-3">
          <div><span className="text-muted">Öğrenci no:</span> <strong>{app.studentNo}</strong></div>
          <div><span className="text-muted">E-posta:</span> <strong>{app.email}</strong></div>
          <div><span className="text-muted">Telefon:</span> <strong>{app.phone}</strong></div>
          <div><span className="text-muted">Fakülte / Bölüm:</span> <strong>{app.facultyName} / {app.departmentName}</strong></div>
          <div><span className="text-muted">Sınıf / GNO:</span> <strong>{app.grade}. sınıf · {app.gpa}</strong></div>
          <div><span className="text-muted">Kategori:</span> <strong>{CATEGORY_LABELS[app.category as keyof typeof CATEGORY_LABELS] ?? app.category}</strong></div>
          <div><span className="text-muted">Durum:</span> <strong>{STATUS_LABELS[app.status]}</strong></div>
          <div><span className="text-muted">Öğrenci durumu:</span> <strong>{STUDENT_STATUS_LABELS[app.studentStatus]}</strong></div>
          <div><span className="text-muted">Toplam puan:</span> <strong>{app.score.finalScore.toFixed(2)}</strong></div>
        </div>
        {app.hasPreviousRejection && <p className="font-bold text-accent">Önceki etkinlikte ret aldığı için öncelik bonusu (+{app.score.prevRejectedBonus}) uygulandı.</p>}
        <div className="pt-2 flex flex-wrap gap-3">
          <a href={`/api/files/${app.transcriptFileId}`} className="px-btn bg-surface px-4 py-2 text-sm">Transkripti indir</a>
          {app.portfolioUrl && <a href={app.portfolioUrl} target="_blank" rel="noopener noreferrer" className="px-btn bg-surface px-4 py-2 text-sm">Portfolyo ↗</a>}
        </div>
        {app.technologies && <p><strong>Teknolojiler:</strong> {app.technologies}</p>}
        {app.experience && <p><strong>Deneyim:</strong> {app.experience}</p>}
        {app.motivation && <p><strong>Motivasyon:</strong> {app.motivation}</p>}
      </section>

      <section className="px-card p-6 space-y-3">
        <h2 className="text-xl font-bold">Transkript inceleme</h2>
        <StudentStatusForm eventId={event.id} applicationId={app.id} current={app.studentStatus} />
      </section>

      {app.githubUsername && (
        <section className="px-card p-6 space-y-3">
          <h2 className="text-xl font-bold">GitHub profili (@{app.githubUsername})</h2>
          {app.github ? (
            app.github.status === "ok" ? (
              <p className="text-sm font-mono">
                Puan: <strong>{app.github.computedScore}</strong> · Depo: {app.github.publicRepos ?? 0} · Son 12 ay aktif depo: {app.github.followers ?? 0} · README oranı: %{app.github.totalStars ?? 0}
                {app.github.topLanguages?.length ? ` · Diller: ${app.github.topLanguages.join(", ")}` : ""}
              </p>
            ) : (
              <p className="text-sm text-muted">GitHub alınamadı ({app.github.status}): {app.github.errorMessage}</p>
            )
          ) : (
            <p className="text-sm text-muted">Henüz sorgulanmadı.</p>
          )}
          <RefreshGithubForm eventId={event.id} applicationId={app.id} />
        </section>
      )}

      <section className="px-card p-6 space-y-4">
        <h2 className="text-xl font-bold">Bağımsız puanım ve özel not</h2>
        <EvaluationForm eventId={event.id} applicationId={app.id} criteria={criteria}
          initialScores={app.myEvaluation?.scores ?? {}} initialNote={app.myEvaluation?.privateNote ?? ""} />
        {app.evaluations.length > 0 && (
          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="mb-2 text-sm font-bold">Tüm değerlendiriciler ({app.evaluations.length})</h3>
            <ul className="space-y-1.5 text-sm">
              {app.evaluations.map((ev) => (
                <li key={ev.evaluatorUserId}>
                  <strong>{ev.evaluatorName}:</strong> {ev.totalScore.toFixed(1)}
                  {ev.privateNote ? ` — "${ev.privateNote}"` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="px-card p-6 space-y-3">
        <h2 className="text-xl font-bold">Gerekçeli manuel karar</h2>
        <ManualDecisionForm eventId={event.id} applicationId={app.id}
          currentDecision={app.decision?.decision ?? "accepted"}
          currentRank={app.decision?.rankOrder ? String(app.decision.rankOrder) : ""}
          currentReason={app.decision?.reason ?? ""} />
      </section>
    </EventShell>
  );
}
