import "server-only";
import { db, isForeignKeyViolation } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { getEventsByIds } from "../events/service";
import { listEventMembers } from "../identity/service";
import { deliverReminder } from "../notifications/reminders";
import { formatDateTR } from "@/lib/datetime";
import { assertNotArchived } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import * as repo from "./repo";
import { answerSchema, feedbackSchema, instructorAssignSchema, materialSchema, questionSchema, sessionSchema } from "./validation";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function listTrainingSessions(actor: Actor, eventId: string) {
  if (!can(actor, "training.access", { eventId })) throw notFound();
  const sessions = await repo.listSessions(eventId);
  const instructors = await repo.listInstructorsForSessions(sessions.map((s) => s.id));
  return sessions.map((s) => ({
    ...s,
    instructors: instructors.filter((i) => i.row.sessionId === s.id).map((i) => ({ userId: i.row.userId, role: i.row.role, fullName: i.fullName })),
  }));
}

export async function listTrainingSessionsDetailed(actor: Actor, eventId: string) {
  const sessions = await listTrainingSessions(actor, eventId);
  return Promise.all(
    sessions.map(async (s) => {
      const [materials, questions, feedbacks] = await Promise.all([
        repo.listMaterials(s.id),
        repo.listQuestions(s.id),
        repo.listFeedback(s.id),
      ]);
      const avgRating = feedbacks.length > 0 ? Math.round((feedbacks.reduce((acc, f) => acc + f.rating, 0) / feedbacks.length) * 100) / 100 : null;
      return {
        ...s,
        materials,
        questions,
        avgRating,
        feedbackCount: feedbacks.length,
        myFeedback: feedbacks.find((f) => f.userId === actor.userId) ?? null,
      };
    }),
  );
}

export async function getTrainingSessionDetail(actor: Actor, eventId: string, sessionId: string) {
  if (!can(actor, "training.access", { eventId })) throw notFound();
  if (!isUuid(sessionId)) throw notFound();
  const session = await repo.findSession(eventId, sessionId);
  if (!session) throw notFound();
  const [instructors, materials, questions, feedbacks] = await Promise.all([
    repo.listInstructorsForSessions([session.id]),
    repo.listMaterials(session.id),
    repo.listQuestions(session.id),
    repo.listFeedback(session.id),
  ]);
  const avgRating = feedbacks.length > 0 ? Math.round((feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length) * 100) / 100 : null;
  return {
    session,
    instructors: instructors.map((i) => ({ userId: i.row.userId, role: i.row.role, fullName: i.fullName })),
    materials,
    questions,
    avgRating,
    feedbackCount: feedbacks.length,
    myFeedback: feedbacks.find((f) => f.userId === actor.userId) ?? null,
  };
}

export async function createTrainingSession(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "training.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = sessionSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const computedMins = Math.max(1, Math.round((p.data.endsAt.getTime() - p.data.startsAt.getTime()) / 60_000));
  const plannedMinutes = p.data.plannedMinutes ?? Math.min(1440, computedMins);
  return db().transaction(async (tx) => {
    const row = await repo.insertSession({ eventId, ...p.data, plannedMinutes }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "training.session_create", resourceType: "training_session", resourceId: row.id, eventId, metadata: { title: row.title } }, tx);
    return row;
  });
}

/** Program değişikliği bildirimi (PDF 06): katılımcılar ve oturumun eğitmenleri, panel + e-posta. */
async function notifyScheduleChange(eventId: string, session: { id: string; title: string }, body: string, recipients: string[]) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  for (const userId of new Set(recipients)) {
    await deliverReminder(
      { userId, eventId, sourceId: `training-change:${session.id}:${Date.now()}`, title: `Program değişikliği — ${session.title}`, body, link: `/panel/etkinlik/${slug}/egitim` },
      undefined,
      "system",
    );
  }
}

async function scheduleRecipients(actor: Actor, eventId: string, sessionId: string) {
  const [members, teachers] = await Promise.all([listEventMembers(actor, eventId), repo.listInstructorsForSessions([sessionId])]);
  return [...members.filter((m) => m.role === "participant").map((m) => m.userId), ...teachers.map((t) => t.row.userId)];
}

export async function updateTrainingSession(actor: Actor, eventId: string, sessionId: string, input: unknown) {
  if (!can(actor, "training.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId)) throw notFound();
  const p = sessionSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const computedMins = Math.max(1, Math.round((p.data.endsAt.getTime() - p.data.startsAt.getTime()) / 60_000));
  const plannedMinutes = p.data.plannedMinutes ?? Math.min(1440, computedMins);
  const before = await repo.findSession(eventId, sessionId);
  const row = await db().transaction(async (tx) => {
    const r = await repo.updateSession(eventId, sessionId, { ...p.data, plannedMinutes }, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "training.session_update", resourceType: "training_session", resourceId: r.id, eventId, metadata: { title: r.title } }, tx);
    return r;
  });
  if (!row) throw notFound();
  if (before && (before.startsAt.getTime() !== row.startsAt.getTime() || before.endsAt.getTime() !== row.endsAt.getTime() || before.location !== row.location)) {
    const when = formatDateTR(row.startsAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    await notifyScheduleChange(eventId, row, `"${row.title}" artık ${when}${row.location ? `, ${row.location}` : ""}.`, await scheduleRecipients(actor, eventId, row.id));
  }
  return row;
}

export async function deleteTrainingSession(actor: Actor, eventId: string, sessionId: string) {
  if (!can(actor, "training.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId)) throw notFound();
  const recipients = await scheduleRecipients(actor, eventId, sessionId); // silinmeden önce (eğitmen atamaları da silinir)
  const row = await db().transaction(async (tx) => {
    const r = await repo.deleteSession(eventId, sessionId, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "training.session_delete", resourceType: "training_session", resourceId: r.id, eventId }, tx);
    return r;
  }).catch((e) => {
    if (isForeignKeyViolation(e)) throw conflict("Bu oturuma hakediş yazılmış, silinemez. Oturumu düzenleyebilirsin.");
    throw e;
  });
  if (!row) throw notFound();
  await notifyScheduleChange(eventId, row, `"${row.title}" oturumu programdan kaldırıldı.`, recipients);
  return row;
}

export async function assignSessionInstructor(actor: Actor, eventId: string, sessionId: string, input: unknown) {
  if (!can(actor, "training.manage", { eventId })) throw notFound();
  if (!isUuid(sessionId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const p = instructorAssignSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const row = await repo.assignInstructor({ sessionId, ...p.data }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "training.instructor_assign", resourceType: "training_session", resourceId: sessionId, eventId, metadata: { userId: p.data.userId, role: p.data.role } }, tx);
    return row;
  });
}

export async function removeSessionInstructor(actor: Actor, eventId: string, sessionId: string, userId: string) {
  if (!can(actor, "training.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId) || !isUuid(userId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const row = await db().transaction(async (tx) => {
    const r = await repo.removeInstructor(sessionId, userId, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "training.instructor_remove", resourceType: "training_session", resourceId: sessionId, eventId, metadata: { userId } }, tx);
    return r;
  });
  if (!row) throw notFound();
  return row;
}

export async function addTrainingMaterial(actor: Actor, eventId: string, sessionId: string, input: unknown) {
  if (!can(actor, "training.teach", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const p = materialSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const row = await repo.insertMaterial({ sessionId, uploadedBy: actor.userId, ...p.data }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "training.material_add", resourceType: "training_material", resourceId: row.id, eventId }, tx);
    return row;
  });
}

export async function deleteTrainingMaterial(actor: Actor, eventId: string, sessionId: string, materialId: string) {
  if (!can(actor, "training.teach", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId) || !isUuid(materialId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const row = await db().transaction(async (tx) => {
    const r = await repo.deleteMaterial(sessionId, materialId, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "training.material_delete", resourceType: "training_material", resourceId: r.id, eventId }, tx);
    return r;
  });
  if (!row) throw notFound();
  return row;
}

export async function askTrainingQuestion(actor: Actor, eventId: string, sessionId: string, input: unknown) {
  if (!can(actor, "training.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const p = questionSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return repo.insertQuestion({ sessionId, authorUserId: actor.userId, question: p.data.question });
}

export async function answerTrainingQuestion(actor: Actor, eventId: string, sessionId: string, questionId: string, input: unknown) {
  if (!can(actor, "training.teach", { eventId })) throw notFound();
  if (!isUuid(sessionId) || !isUuid(questionId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const p = answerSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const row = await repo.answerQuestion(questionId, sessionId, p.data.answer, actor.userId);
  if (!row) throw notFound();
  return row;
}

export async function submitTrainingFeedback(actor: Actor, eventId: string, sessionId: string, input: unknown) {
  if (!can(actor, "training.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId) || !(await repo.findSession(eventId, sessionId))) throw notFound();
  const p = feedbackSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return repo.upsertFeedback({ sessionId, userId: actor.userId, ...p.data });
}
