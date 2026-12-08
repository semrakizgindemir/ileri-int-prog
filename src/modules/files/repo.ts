import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { files } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update">;
export type FileRow = typeof files.$inferSelect;

export const insert = async (v: typeof files.$inferInsert, x: Executor = db()) => (await x.insert(files).values(v).returning())[0]!;
export const findActive = async (id: string, x: Executor = db()) =>
  (await x.select().from(files).where(and(eq(files.id, id), isNull(files.deletedAt))).limit(1))[0];
export const usedBytes = async (ownerUserId: string, x: Executor = db()) =>
  Number((await x.select({ n: sql<string>`coalesce(sum(${files.sizeBytes}), 0)` }).from(files).where(and(eq(files.ownerUserId, ownerUserId), isNull(files.deletedAt))))[0]!.n);
export const markDeleted = async (id: string, x: Executor = db()) =>
  (await x.update(files).set({ deletedAt: sql`now()` }).where(and(eq(files.id, id), isNull(files.deletedAt))).returning())[0];
export const listActiveOlderThan = (purpose: string, cutoff: Date, limit = 200, x: Executor = db()) =>
  x.select().from(files).where(and(eq(files.purpose, purpose), isNull(files.deletedAt), lt(files.createdAt, cutoff))).limit(limit);
