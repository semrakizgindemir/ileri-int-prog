import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "../identity/schema";
import { trainingFeedback, trainingInstructors, trainingMaterials, trainingQuestions, trainingSessions } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;

export const listSessions = (eventId: string, x: Executor = db()) =>
  x.select().from(trainingSessions).where(eq(trainingSessions.eventId, eventId)).orderBy(asc(trainingSessions.startsAt));

export const findSession = async (eventId: string, sessionId: string, x: Executor = db()) =>
  (await x.select().from(trainingSessions).where(and(eq(trainingSessions.eventId, eventId), eq(trainingSessions.id, sessionId))).limit(1))[0];

export const insertSession = async (v: typeof trainingSessions.$inferInsert, x: Executor = db()) =>
  (await x.insert(trainingSessions).values(v).returning())[0]!;

export const updateSession = async (
  eventId: string,
  sessionId: string,
  v: Partial<Pick<typeof trainingSessions.$inferInsert, "title" | "description" | "location" | "startsAt" | "endsAt" | "plannedMinutes">>,
  x: Executor = db(),
) =>
  (
    await x
      .update(trainingSessions)
      .set(v)
      .where(and(eq(trainingSessions.eventId, eventId), eq(trainingSessions.id, sessionId)))
      .returning()
  )[0];

export const deleteSession = async (eventId: string, sessionId: string, x: Executor = db()) =>
  (await x.delete(trainingSessions).where(and(eq(trainingSessions.eventId, eventId), eq(trainingSessions.id, sessionId))).returning())[0];

export const listInstructorsForSessions = (sessionIds: string[], x: Executor = db()) =>
  sessionIds.length === 0
    ? Promise.resolve([])
    : x
        .select({ row: trainingInstructors, fullName: users.fullName, email: users.email })
        .from(trainingInstructors)
        .innerJoin(users, eq(trainingInstructors.userId, users.id))
        .where(inArray(trainingInstructors.sessionId, sessionIds));

export const assignInstructor = async (v: typeof trainingInstructors.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(trainingInstructors)
      .values(v)
      .onConflictDoUpdate({ target: [trainingInstructors.sessionId, trainingInstructors.userId], set: { role: v.role } })
      .returning()
  )[0]!;

export const removeInstructor = async (sessionId: string, userId: string, x: Executor = db()) =>
  (await x.delete(trainingInstructors).where(and(eq(trainingInstructors.sessionId, sessionId), eq(trainingInstructors.userId, userId))).returning())[0];

export const listMaterials = (sessionId: string, x: Executor = db()) =>
  x.select().from(trainingMaterials).where(eq(trainingMaterials.sessionId, sessionId)).orderBy(asc(trainingMaterials.createdAt));

export const insertMaterial = async (v: typeof trainingMaterials.$inferInsert, x: Executor = db()) =>
  (await x.insert(trainingMaterials).values(v).returning())[0]!;

export const deleteMaterial = async (sessionId: string, materialId: string, x: Executor = db()) =>
  (await x.delete(trainingMaterials).where(and(eq(trainingMaterials.sessionId, sessionId), eq(trainingMaterials.id, materialId))).returning())[0];

export const listQuestions = (sessionId: string, x: Executor = db()) =>
  x
    .select({ q: trainingQuestions, authorName: users.fullName })
    .from(trainingQuestions)
    .innerJoin(users, eq(trainingQuestions.authorUserId, users.id))
    .where(eq(trainingQuestions.sessionId, sessionId))
    .orderBy(asc(trainingQuestions.createdAt));

export const insertQuestion = async (v: typeof trainingQuestions.$inferInsert, x: Executor = db()) =>
  (await x.insert(trainingQuestions).values(v).returning())[0]!;

export const answerQuestion = async (questionId: string, sessionId: string, answer: string, answeredBy: string, x: Executor = db()) =>
  (
    await x
      .update(trainingQuestions)
      .set({ answer, answeredBy, answeredAt: new Date() })
      .where(and(eq(trainingQuestions.id, questionId), eq(trainingQuestions.sessionId, sessionId)))
      .returning()
  )[0];

export const upsertFeedback = async (v: typeof trainingFeedback.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(trainingFeedback)
      .values(v)
      .onConflictDoUpdate({ target: [trainingFeedback.sessionId, trainingFeedback.userId], set: { rating: v.rating, comment: v.comment } })
      .returning()
  )[0]!;

export const listFeedback = (sessionId: string, x: Executor = db()) =>
  x.select().from(trainingFeedback).where(eq(trainingFeedback.sessionId, sessionId));
