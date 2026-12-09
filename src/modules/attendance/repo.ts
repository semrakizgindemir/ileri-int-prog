import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventMemberships, users } from "../identity/schema";
import { trainingSessions } from "../training/schema";
import { attendanceHistory, attendanceRecords } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;

export const findRecord = async (sessionId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(attendanceRecords).where(and(eq(attendanceRecords.sessionId, sessionId), eq(attendanceRecords.userId, userId))).limit(1))[0];

export const insertRecord = async (v: typeof attendanceRecords.$inferInsert, x: Executor = db()) =>
  (await x.insert(attendanceRecords).values(v).returning())[0]!;

export const updateRecord = async (id: string, status: string, note: string | null, recordedBy: string, now: Date, x: Executor = db()) =>
  (
    await x
      .update(attendanceRecords)
      .set({ status, note, recordedBy, updatedAt: now })
      .where(eq(attendanceRecords.id, id))
      .returning()
  )[0]!;

export const insertHistory = (v: typeof attendanceHistory.$inferInsert, x: Executor = db()) =>
  x.insert(attendanceHistory).values(v);

export const listEventRecords = (eventId: string, x: Executor = db()) =>
  x.select().from(attendanceRecords).where(eq(attendanceRecords.eventId, eventId));

export const listEventParticipants = (eventId: string, x: Executor = db()) =>
  x
    .select({ userId: users.id, fullName: users.fullName, email: users.email })
    .from(eventMemberships)
    .innerJoin(users, eq(eventMemberships.userId, users.id))
    .where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "participant")));

export const countEventSessions = async (eventId: string, x: Executor = db()) =>
  (await x.select({ id: trainingSessions.id }).from(trainingSessions).where(eq(trainingSessions.eventId, eventId))).length;

export const findSessionInEvent = async (eventId: string, sessionId: string, x: Executor = db()) =>
  (await x.select().from(trainingSessions).where(and(eq(trainingSessions.eventId, eventId), eq(trainingSessions.id, sessionId))).limit(1))[0];

export const listEventAttendanceHistory = (eventId: string, limit = 40, x: Executor = db()) =>
  x
    .select({
      history: attendanceHistory,
      sessionTitle: trainingSessions.title,
      participantId: attendanceRecords.userId,
    })
    .from(attendanceHistory)
    .innerJoin(attendanceRecords, eq(attendanceHistory.recordId, attendanceRecords.id))
    .innerJoin(trainingSessions, eq(attendanceRecords.sessionId, trainingSessions.id))
    .where(eq(attendanceRecords.eventId, eventId))
    .orderBy(desc(attendanceHistory.changedAt))
    .limit(limit);
