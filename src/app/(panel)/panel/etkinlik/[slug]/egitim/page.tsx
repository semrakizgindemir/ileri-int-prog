import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR, toLocalInput } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listTrainingSessionsDetailed } from "@/modules/training/service";
import {
  AnswerQuestionForm,
  AssignInstructorForm,
  CreateSessionForm,
  DeleteMaterialButton,
  DeleteSessionButton,
  EditSessionForm,
  QuickSessionForms,
  RemoveInstructorButton,
} from "@/modules/training/ui/TrainingForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Eğitim kampı — BAUNTEK Game Jam" };

export default async function EventTrainingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; yalnızca organizatör, eğitmen/yardımcı ve katılımcı erişir.
  const { user, actor } = await requireCan("training.access", { eventId: event.id });
  const canManage = can(actor, "training.manage", { eventId: event.id });
  const canTeach = can(actor, "training.teach", { eventId: event.id });
  const canFeedback = !canTeach;

  const [sessions, members, unreadCount] = await Promise.all([
    listTrainingSessionsDetailed(actor, event.id),
    canManage ? listEventMembers(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);

  const instructorChoices = members.filter((m) => m.role === "instructor" || m.role === "assistant_instructor");

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="egitim" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">Eğitim kampı ({sessions.length} oturum)</h1>

      {canManage && (
        <section className="px-card p-6">
          <h2 className="mb-4 text-xl font-bold">Yeni eğitim oturumu</h2>
          <CreateSessionForm eventId={event.id} />
        </section>
      )}

      <section className="space-y-5">
        {sessions.length === 0 ? (
          <p className="px-card p-6 text-sm text-muted">Henüz eğitim oturumu eklenmemiş.</p>
        ) : (
          sessions.map((s) => (
            <article key={s.id} className="px-card p-5 text-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <div className="font-mono text-xs text-muted">
                    {formatDateTR(s.startsAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {s.plannedMinutes} dk
                    {s.location ? ` · ${s.location}` : ""}
                    {s.avgRating !== null ? ` · Ortalama puan: ${s.avgRating}/5 (${s.feedbackCount})` : ""}
                  </div>
                </div>
                {canManage && <DeleteSessionButton eventId={event.id} sessionId={s.id} />}
              </div>

              {s.description && <p>{s.description}</p>}

              {canManage && (
                <EditSessionForm
                  eventId={event.id}
                  session={{
                    id: s.id,
                    title: s.title,
                    description: s.description,
                    location: s.location,
                    startsAtLocal: toLocalInput(s.startsAt),
                    endsAtLocal: toLocalInput(s.endsAt),
                  }}
                />
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>Eğitmenler:</span>
                {s.instructors.length === 0 ? (
                  <strong>Henüz atanmadı</strong>
                ) : (
                  s.instructors.map((i) => (
                    <span key={i.userId} className="inline-flex items-center border border-[var(--border)] bg-surface-2 px-2 py-0.5 text-ink">
                      <strong>{i.fullName}</strong>
                      <span className="ml-1 font-mono text-[11px] text-muted">
                        ({i.role === "assistant_instructor" ? "Yardımcı" : "Eğitmen"})
                      </span>
                      {canManage && (
                        <RemoveInstructorButton eventId={event.id} sessionId={s.id} userId={i.userId} fullName={i.fullName} />
                      )}
                    </span>
                  ))
                )}
              </div>

              {canManage && (
                <AssignInstructorForm eventId={event.id} sessionId={s.id} instructors={instructorChoices} />
              )}

              {/* Materyaller */}
              {s.materials.length > 0 && (
                <div className="border-t border-[var(--border)] pt-3">
                  <h4 className="mb-1.5 font-bold">Materyaller ({s.materials.length})</h4>
                  <ul className="space-y-1">
                    {s.materials.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="border border-[var(--border)] px-1.5 py-0.5 font-mono text-[11px] uppercase">{m.kind}</span>
                          {m.url ? (
                            <a href={m.url} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">{m.title} ↗</a>
                          ) : (
                            <span className="font-medium">{m.title}</span>
                          )}
                          {m.body && <span className="text-muted">— {m.body}</span>}
                        </div>
                        {canTeach && <DeleteMaterialButton eventId={event.id} sessionId={s.id} materialId={m.id} />}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Soru & Cevap */}
              {s.questions.length > 0 && (
                <div className="border-t border-[var(--border)] pt-3 space-y-2">
                  <h4 className="font-bold">Soru & Cevap ({s.questions.length})</h4>
                  <ul className="space-y-2">
                    {s.questions.map(({ q, authorName }) => (
                      <li key={q.id} className="border border-[var(--border)] bg-surface-2 p-3">
                        <div>
                          <strong>{authorName}:</strong> {q.question}
                        </div>
                        {q.answer ? (
                          <div className="mt-1 text-muted">
                            <strong>Yanıt:</strong> {q.answer}
                          </div>
                        ) : canTeach ? (
                          <AnswerQuestionForm eventId={event.id} sessionId={s.id} questionId={q.id} />
                        ) : (
                          <div className="mt-1 text-xs text-muted">Henüz yanıtlanmadı.</div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <QuickSessionForms eventId={event.id} sessionId={s.id} canTeach={canTeach} canFeedback={canFeedback} />
            </article>
          ))
        )}
      </section>
    </EventShell>
  );
}
