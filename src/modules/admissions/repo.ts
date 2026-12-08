import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications } from "../applications/schema";
import { eventMemberships, users } from "../identity/schema";
import { selectionDecisions } from "../selection/schema";
import { admissionOffers } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete" | "execute">;

export const lockCategory = (eventId: string, category: string, x: Executor) =>
  x.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`admission:${eventId}:${category}`}, 0))`);

export const findApplicationForOffer = async (eventId: string, applicationId: string, x: Executor = db()) =>
  (
    await x
      .select({ app: applications, email: users.email })
      .from(applications)
      .innerJoin(users, eq(applications.userId, users.id))
      .where(and(eq(applications.eventId, eventId), eq(applications.id, applicationId)))
      .limit(1)
  )[0];

export const countOccupied = async (eventId: string, category: string, x: Executor = db()) =>
  Number(
    (
      await x
        .select({ n: sql<string>`count(*)` })
        .from(admissionOffers)
        .where(and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.category, category), inArray(admissionOffers.status, ["pending", "confirmed"])))
    )[0]!.n,
  );

export const countConfirmed = async (eventId: string, category: string, x: Executor = db()) =>
  Number(
    (
      await x
        .select({ n: sql<string>`count(*)` })
        .from(admissionOffers)
        .where(and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.category, category), eq(admissionOffers.status, "confirmed")))
    )[0]!.n,
  );

export const insertOffer = async (v: typeof admissionOffers.$inferInsert, x: Executor = db()) =>
  (await x.insert(admissionOffers).values(v).returning())[0]!;

export const findOfferByUser = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(admissionOffers).where(and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.userId, userId))).limit(1))[0];

export const updateOfferStatus = async (id: string, status: string, respondedAt: Date | null, now: Date, x: Executor = db()) =>
  (
    await x
      .update(admissionOffers)
      .set({ status, respondedAt, updatedAt: now })
      .where(eq(admissionOffers.id, id))
      .returning()
  )[0];

export const expirePendingForEvent = async (eventId: string, now: Date, category?: string, x: Executor = db()) => {
  const cond = category
    ? and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.category, category), eq(admissionOffers.status, "pending"), lte(admissionOffers.expiresAt, now))
    : and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.status, "pending"), lte(admissionOffers.expiresAt, now));
  const expired = await x.update(admissionOffers).set({ status: "expired", updatedAt: now }).where(cond).returning();
  if (expired.length > 0) {
    await x
      .update(applications)
      .set({ status: "rejected", updatedAt: now })
      .where(inArray(applications.id, expired.map((o) => o.applicationId)));
  }
  return expired;
};

export const expireAllPending = async (now: Date, x: Executor = db()) => {
  const expired = await x
    .update(admissionOffers)
    .set({ status: "expired", updatedAt: now })
    .where(and(eq(admissionOffers.status, "pending"), lte(admissionOffers.expiresAt, now)))
    .returning();
  if (expired.length > 0) {
    await x
      .update(applications)
      .set({ status: "rejected", updatedAt: now })
      .where(inArray(applications.id, expired.map((o) => o.applicationId)));
  }
  return expired.length;
};

export const grantParticipantRole = (userId: string, eventId: string, x: Executor = db()) =>
  x.insert(eventMemberships).values({ userId, eventId, role: "participant" }).onConflictDoNothing();

export const listOffersForEvent = (eventId: string, x: Executor = db()) =>
  x
    .select({
      offer: admissionOffers,
      fullName: applications.fullName,
      studentNo: applications.studentNo,
      email: users.email,
    })
    .from(admissionOffers)
    .innerJoin(applications, eq(admissionOffers.applicationId, applications.id))
    .innerJoin(users, eq(admissionOffers.userId, users.id))
    .where(eq(admissionOffers.eventId, eventId))
    .orderBy(asc(admissionOffers.createdAt));

export const listUninvitedByStatus = async (eventId: string, status: "accepted" | "waitlisted", category?: string, x: Executor = db()) => {
  const rows = await x
    .select({
      applicationId: applications.id,
      category: applications.category,
      grade: applications.grade,
      rankOrder: selectionDecisions.rankOrder,
      createdAt: applications.createdAt,
    })
    .from(applications)
    .leftJoin(selectionDecisions, eq(selectionDecisions.applicationId, applications.id))
    .leftJoin(admissionOffers, eq(admissionOffers.applicationId, applications.id))
    .where(
      and(
        eq(applications.eventId, eventId),
        eq(applications.status, status),
        category ? eq(applications.category, category) : sql`true`,
        sql`${admissionOffers.id} is null`,
      ),
    )
    .orderBy(sql`${selectionDecisions.rankOrder} asc nulls last`, asc(applications.createdAt));
  return rows;
};

export const findGradesForOffers = async (applicationIds: string[], x: Executor = db()) => {
  if (applicationIds.length === 0) return new Map<string, number>();
  const rows = await x.select({ id: applications.id, grade: applications.grade }).from(applications).where(inArray(applications.id, applicationIds));
  return new Map(rows.map((r) => [r.id, r.grade]));
};
