import { CalendarDays, ExternalLink, MessageCircleQuestion, Pencil, Plus, Star, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, dateTime } from "@/components/panel/ui";
import Calendar from "@/components/panel/Calendar";
import LongText from "@/components/ui/LongText";
import Modal from "@/components/ui/Modal";
import { formatDateTR, toLocalInput } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { listTrainingSessionsDetailed } from "@/modules/training/service";
import {
  AddMaterialForm,
  AnswerQuestionForm,
  AskQuestionForm,
  AssignInstructorForm,
  CreateSessionForm,
  DeleteMaterialButton,
  DeleteSessionButton,
  EditSessionForm,
  SessionFeedbackForm,
  RemoveInstructorButton,
} from "@/modules/training/ui/TrainingForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oturumlar — BAUNTEK Game Jam" };

const MATERIAL_KIND: Record<string, string> = { link: "Bağlantı", pdf: "PDF", code: "Kod", video: "Video", note: "Not" };

export default async function EventTrainingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri 404 alır; yalnızca organizatör, eğitmen/yardımcı ve katılımcı erişir.
  const { actor } = await requireCan("training.access", { eventId: event.id });
  const canManage = can(actor, "training.manage", { eventId: event.id });
  const canTeach = can(actor, "training.teach", { eventId: event.id });
  const canFeedback = !canTeach;

  const [sessions, members] = await Promise.all([
    listTrainingSessionsDetailed(actor, event.id),
    canManage ? listEventMembers(actor, event.id) : Promise.resolve([]),
  ]);

  const instructorChoices = members.filter((m) => m.role === "instructor" || m.role === "assistant_instructor");

  return (
    <>
      <PageHeader
        title="Oturumlar"
        description={canManage ? "Oturumları planla, eğitmen ata, materyal ve soruları takip et." : canTeach ? "Oturum materyalleri ve katılımcı soruları." : "Oturum takvimi, materyaller ve sorular."}
        actions={canManage && (
          <Modal className="btn btn-primary" trigger={<><Plus aria-hidden />Yeni oturum</>} title="Yeni oturum"><CreateSessionForm eventId={event.id} /></Modal>
        )}
      />
      {sessions.length === 0 ? (
        <Card><Empty title="Henüz oturum yok" icon={<CalendarDays aria-hidden />}>{event.status === "archived" ? "Bu etkinlikte oturum yapılmamış." : canManage ? "İlk oturumu sağ üstteki düğmeyle ekle." : "Oturumlar planlandığında burada görünür."}</Empty></Card>
      ) : (
        <>
        <Card title="Takvim">
          <Calendar items={sessions.map((s) => ({ id: s.id, title: s.title, day: toLocalInput(s.startsAt).slice(0, 10), time: toLocalInput(s.startsAt).slice(11, 16) }))} />
        </Card>
        {sessions.map((s) => (
        <div key={s.id} id={`oturum-${s.id}`} className="scroll-mt-20">
        <Card
          title={s.title}
          description={`${formatDateTR(s.startsAt, dateTime)} · ${s.plannedMinutes} dk${s.location ? ` · ${s.location}` : ""}`}
          actions={
            <>
              {s.avgRating !== null && <Badge plain><Star aria-hidden className="size-3" />{s.avgRating}/5 ({s.feedbackCount})</Badge>}
              {canTeach && (
                <Modal className="btn btn-sm" trigger={<><Plus aria-hidden />Materyal</>} triggerLabel={`${s.title}: materyal ekle`} title="Materyal ekle" description={s.title}>
                  <AddMaterialForm eventId={event.id} sessionId={s.id} />
                </Modal>
              )}
              {canFeedback && (
                <>
                  <Modal size="sm" className="btn btn-sm" trigger={<><MessageCircleQuestion aria-hidden />Soru sor</>} title="Soru sor" description={s.title}><AskQuestionForm eventId={event.id} sessionId={s.id} /></Modal>
                  <Modal size="sm" className="btn btn-sm" trigger={<><Star aria-hidden />Değerlendir</>} title="Oturumu değerlendir" description={s.title}><SessionFeedbackForm eventId={event.id} sessionId={s.id} /></Modal>
                </>
              )}
              {canManage && (
                <>
                  <Modal className="btn btn-ghost btn-icon btn-sm" trigger={<Pencil aria-hidden />} triggerLabel={`${s.title} oturumunu düzenle`} title="Oturumu düzenle">
                    <EditSessionForm eventId={event.id} session={{ id: s.id, title: s.title, description: s.description, location: s.location, startsAtLocal: toLocalInput(s.startsAt), endsAtLocal: toLocalInput(s.endsAt) }} />
                  </Modal>
                  <DeleteSessionButton eventId={event.id} sessionId={s.id} />
                </>
              )}
            </>
          }
        >
          <div className="space-y-5">
            {s.description && <LongText className="text-muted">{s.description}</LongText>}
            <div>
              <h3 className="label-text">Eğitmenler</h3>
              <div className="flex flex-wrap items-center gap-2">
                {s.instructors.length === 0 && <span className="text-muted">Henüz atanmadı</span>}
                {s.instructors.map((i) => (
                  <span key={i.userId} className="inline-flex items-center gap-2 border border-line bg-surface-2 py-1 pl-3 pr-2">
                    {i.fullName}{i.role === "assistant_instructor" && <span className="text-muted">yardımcı</span>}
                    {canManage && <RemoveInstructorButton eventId={event.id} sessionId={s.id} userId={i.userId} fullName={i.fullName} />}
                  </span>
                ))}
                {canManage && (
                  <Modal size="sm" className="btn btn-ghost btn-sm" trigger={<><UserPlus aria-hidden />Ata</>} triggerLabel={`${s.title}: eğitmen ata`} title="Eğitmen ata" description={s.title}>
                    <AssignInstructorForm eventId={event.id} sessionId={s.id} instructors={instructorChoices} />
                  </Modal>
                )}
              </div>
            </div>

            {s.materials.length > 0 && (
              <div>
                <h3 className="label-text">Materyaller</h3>
                <ul className="divide-y divide-line border border-line">
                  {s.materials.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-4 py-2">
                      <Badge plain>{MATERIAL_KIND[m.kind] ?? m.kind}</Badge>
                      <div className="min-w-0 flex-1">
                        {m.url
                          ? <a href={m.url} target="_blank" rel="noopener noreferrer" className="link hit inline-flex items-center gap-2">{m.title}<ExternalLink aria-hidden className="size-3.5" /></a>
                          : <span className="font-medium">{m.title}</span>}
                        {m.body && <LongText className="text-muted">{m.body}</LongText>}
                      </div>
                      {canTeach && <DeleteMaterialButton eventId={event.id} sessionId={s.id} materialId={m.id} />}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {s.questions.length > 0 && (
              <div>
                <h3 className="label-text">Sorular</h3>
                <ul className="space-y-3">
                  {s.questions.map(({ q, authorName }) => (
                    <li key={q.id} className="border border-line p-4">
                      <p className="hint">{authorName}</p>
                      <p className="font-medium">{q.question}</p>
                      {q.answer ? <p className="mt-2 border-l-2 border-line pl-3 text-muted">{q.answer}</p>
                        : canTeach ? <div className="mt-2"><AnswerQuestionForm eventId={event.id} sessionId={s.id} questionId={q.id} /></div>
                        : <p className="mt-1 hint">Henüz yanıtlanmadı.</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>
        </div>
        ))}
        </>
      )}
    </>
  );
}
