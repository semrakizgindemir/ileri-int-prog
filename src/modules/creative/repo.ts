import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventMemberships, users } from "../identity/schema";
import { creativeInputs } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;

export const findByUser = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(creativeInputs).where(and(eq(creativeInputs.eventId, eventId), eq(creativeInputs.userId, userId))).limit(1))[0];

export const upsert = async (v: typeof creativeInputs.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(creativeInputs)
      .values(v)
      .onConflictDoUpdate({
        target: [creativeInputs.eventId, creativeInputs.userId],
        set: { concepts: v.concepts, colors: v.colors, sentence: v.sentence, updatedAt: new Date() },
      })
      .returning()
  )[0]!;

export const listEventParticipants = (eventId: string, x: Executor = db()) =>
  x
    .select({ userId: users.id, fullName: users.fullName, email: users.email })
    .from(eventMemberships)
    .innerJoin(users, eq(eventMemberships.userId, users.id))
    .where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "participant")));

export const listSubmittedUserIds = async (eventId: string, x: Executor = db()) => {
  const rows = await x.select({ userId: creativeInputs.userId }).from(creativeInputs).where(eq(creativeInputs.eventId, eventId));
  return new Set(rows.map((r) => r.userId));
};
