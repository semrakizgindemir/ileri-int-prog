import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventMemberships, oneTimeTokens, users } from "./schema";
import type { Role } from "./authorization";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;
export type UserRow = typeof users.$inferSelect;

export const findUserByEmail = async (email: string, x: Executor = db()) =>
  (await x.select().from(users).where(eq(users.email, email)).limit(1))[0];

export const findUserById = async (id: string, x: Executor = db()) =>
  (await x.select().from(users).where(eq(users.id, id)).limit(1))[0];

export const insertUser = async (v: { email: string; fullName: string; isSystemAdmin?: boolean }, x: Executor = db()) =>
  (await x.insert(users).values(v).returning())[0]!;

export const updateProfile = async (id: string, v: { fullName: string; phone?: string | null }, x: Executor = db()) =>
  (await x.update(users).set({ ...v, updatedAt: new Date() }).where(eq(users.id, id)).returning())[0];

export const setPasswordHash = (id: string, passwordHash: string, x: Executor = db()) =>
  x.update(users).set({ passwordHash, updatedAt: new Date(), emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())` }).where(eq(users.id, id));

export const setActive = async (id: string, isActive: boolean, x: Executor = db()) =>
  (await x.update(users).set({ isActive, updatedAt: new Date() }).where(eq(users.id, id)).returning({ id: users.id }))[0];

export const listMemberships = (userId: string, x: Executor = db()) =>
  x.select({ eventId: eventMemberships.eventId, role: eventMemberships.role }).from(eventMemberships).where(eq(eventMemberships.userId, userId));

export const getMembership = async (id: string, x: Executor = db()) =>
  (await x.select().from(eventMemberships).where(eq(eventMemberships.id, id)).limit(1))[0];

/** Aynı (kullanıcı, etkinlik, rol) tekrar eklenirse sessizce yok sayılır; UNIQUE kısıtı mükerrer kaydı engeller. */
export const insertMembership = async (v: { userId: string; eventId: string; role: Role }, x: Executor = db()) =>
  (await x.insert(eventMemberships).values(v).onConflictDoNothing().returning())[0];

export const deleteMembership = (id: string, x: Executor = db()) => x.delete(eventMemberships).where(eq(eventMemberships.id, id));

export const deleteUnusedTokens = (userId: string, purpose: "activation" | "password_reset", x: Executor = db()) =>
  x.delete(oneTimeTokens).where(and(eq(oneTimeTokens.userId, userId), eq(oneTimeTokens.purpose, purpose), isNull(oneTimeTokens.usedAt)));

export const insertToken = (v: { userId: string; purpose: "activation" | "password_reset"; tokenHash: string; expiresAt: Date }, x: Executor = db()) =>
  x.insert(oneTimeTokens).values(v);

/** TEK atomik UPDATE: aynı jeton paralel iki istekle bile yalnızca bir kez tüketilir (tek kullanımlık). */
export const consumeToken = async (tokenHash: string, purpose: "activation" | "password_reset", now: Date, x: Executor = db()) =>
  (await x
    .update(oneTimeTokens)
    .set({ usedAt: now })
    .where(and(eq(oneTimeTokens.tokenHash, tokenHash), eq(oneTimeTokens.purpose, purpose), isNull(oneTimeTokens.usedAt), sql`${oneTimeTokens.expiresAt} > ${now}`))
    .returning({ userId: oneTimeTokens.userId }))[0];

export const listUsers = (x: Executor = db()) =>
  x.select({ id: users.id, email: users.email, fullName: users.fullName, isActive: users.isActive, isSystemAdmin: users.isSystemAdmin, hasPassword: sql<boolean>`${users.passwordHash} is not null` })
    .from(users).orderBy(users.createdAt);

export const listEventMembers = (eventId: string, x: Executor = db()) =>
  x.select({ membershipId: eventMemberships.id, role: eventMemberships.role, userId: users.id, email: users.email, fullName: users.fullName })
    .from(eventMemberships).innerJoin(users, eq(users.id, eventMemberships.userId))
    .where(eq(eventMemberships.eventId, eventId)).orderBy(eventMemberships.role, users.fullName);

/** Verilen etkinliklerde, verilen rolde farklı kişi sayısı (herkese açık istatistik; kişi bilgisi dönmez). */
export const countDistinctMembers = async (role: Role, eventIds: string[], x: Executor = db()) => {
  if (!eventIds.length) return 0;
  const [r] = await x.select({ n: sql<number>`count(distinct ${eventMemberships.userId})::int` }).from(eventMemberships)
    .where(and(eq(eventMemberships.role, role), inArray(eventMemberships.eventId, eventIds)));
  return r?.n ?? 0;
};
