import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "../identity/schema";
import { trainingSessions } from "../training/schema";
import { payrollAdjustments, payrollEntries, payrollRates } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;

export const findUserRate = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(payrollRates).where(and(eq(payrollRates.eventId, eventId), eq(payrollRates.userId, userId))).limit(1))[0];

export const upsertUserRate = async (v: typeof payrollRates.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(payrollRates)
      .values(v)
      .onConflictDoUpdate({ target: [payrollRates.eventId, payrollRates.userId], set: { hourlyRate: v.hourlyRate, updatedBy: v.updatedBy, updatedAt: new Date() } })
      .returning()
  )[0]!;

export const findEntry = async (eventId: string, entryId: string, x: Executor = db()) =>
  (await x.select().from(payrollEntries).where(and(eq(payrollEntries.eventId, eventId), eq(payrollEntries.id, entryId))).limit(1))[0];

export const findEntryBySessionUser = async (sessionId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(payrollEntries).where(and(eq(payrollEntries.sessionId, sessionId), eq(payrollEntries.userId, userId))).limit(1))[0];

export const insertEntry = async (v: typeof payrollEntries.$inferInsert, x: Executor = db()) =>
  (await x.insert(payrollEntries).values(v).returning())[0]!;

export const updatePendingEntry = async (
  id: string,
  v: { role: string; actualMinutes: number; hourlyRate: string; grossAmount: string },
  x: Executor = db(),
) =>
  (
    await x
      .update(payrollEntries)
      .set({ ...v, updatedAt: new Date() })
      .where(and(eq(payrollEntries.id, id), eq(payrollEntries.status, "pending")))
      .returning()
  )[0];

export const approveEntry = async (id: string, approvedBy: string, now: Date, x: Executor = db()) =>
  (
    await x
      .update(payrollEntries)
      .set({ status: "approved", approvedBy, approvedAt: now, updatedAt: now })
      .where(and(eq(payrollEntries.id, id), eq(payrollEntries.status, "pending")))
      .returning()
  )[0];

export const markPaid = async (id: string, paymentRef: string | null, now: Date, x: Executor = db()) =>
  (
    await x
      .update(payrollEntries)
      .set({ status: "paid", paidAt: now, paymentRef, updatedAt: now })
      .where(and(eq(payrollEntries.id, id), eq(payrollEntries.status, "approved")))
      .returning()
  )[0];

export const insertAdjustment = async (v: typeof payrollAdjustments.$inferInsert, x: Executor = db()) =>
  (await x.insert(payrollAdjustments).values(v).returning())[0]!;

export const listAdjustmentsForEntries = (entryIds: string[], x: Executor = db()) =>
  entryIds.length === 0
    ? Promise.resolve([])
    : x.select().from(payrollAdjustments).where(inArray(payrollAdjustments.entryId, entryIds)).orderBy(asc(payrollAdjustments.createdAt));

export const listEntriesWithMeta = (eventId: string, userId?: string, x: Executor = db()) =>
  x
    .select({
      entry: payrollEntries,
      fullName: users.fullName,
      email: users.email,
      sessionTitle: trainingSessions.title,
    })
    .from(payrollEntries)
    .innerJoin(users, eq(payrollEntries.userId, users.id))
    .innerJoin(trainingSessions, eq(payrollEntries.sessionId, trainingSessions.id))
    .where(userId ? and(eq(payrollEntries.eventId, eventId), eq(payrollEntries.userId, userId)) : eq(payrollEntries.eventId, eventId))
    .orderBy(asc(payrollEntries.createdAt));

export const findSession = async (eventId: string, sessionId: string, x: Executor = db()) =>
  (await x.select().from(trainingSessions).where(and(eq(trainingSessions.eventId, eventId), eq(trainingSessions.id, sessionId))).limit(1))[0];
