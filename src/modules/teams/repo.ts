import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications } from "../applications/schema";
import { eventMemberships, users } from "../identity/schema";
import { teamChanges, teamFormationRuns, teamMembers, teams } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete" | "execute">;

export const lockEventTeams = (eventId: string, x: Executor) =>
  x.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`teams:${eventId}`}, 0))`);

/** Etkinliğin aktif katılımcılarını başvuru kategorileriyle listeler (başvurusu yoksa varsayılan programmer). */
export const listParticipantsWithCategory = async (eventId: string, x: Executor = db()) => {
  const rows = await x
    .select({
      userId: eventMemberships.userId,
      category: applications.category,
    })
    .from(eventMemberships)
    .leftJoin(applications, and(eq(applications.eventId, eventId), eq(applications.userId, eventMemberships.userId)))
    .where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "participant")));
  return rows.map((r) => ({
    userId: r.userId,
    category: (r.category === "designer" ? "designer" : "programmer") as "programmer" | "designer",
  }));
};

export const insertRun = async (v: typeof teamFormationRuns.$inferInsert, x: Executor = db()) =>
  (await x.insert(teamFormationRuns).values(v).returning())[0]!;

export const findRun = async (eventId: string, runId: string, x: Executor = db()) =>
  (await x.select().from(teamFormationRuns).where(and(eq(teamFormationRuns.eventId, eventId), eq(teamFormationRuns.id, runId))).limit(1))[0];

export const listRuns = (eventId: string, x: Executor = db()) =>
  x.select().from(teamFormationRuns).where(eq(teamFormationRuns.eventId, eventId)).orderBy(asc(teamFormationRuns.createdAt));

export const insertTeam = async (v: typeof teams.$inferInsert, x: Executor = db()) =>
  (await x.insert(teams).values(v).returning())[0]!;

export const findTeam = async (eventId: string, teamId: string, x: Executor = db()) =>
  (await x.select().from(teams).where(and(eq(teams.eventId, eventId), eq(teams.id, teamId))).limit(1))[0];

export const listEventTeams = (eventId: string, x: Executor = db()) =>
  x.select().from(teams).where(eq(teams.eventId, eventId)).orderBy(asc(teams.name));

export const listActiveMembersForEvent = (eventId: string, x: Executor = db()) =>
  x
    .select({ member: teamMembers, fullName: users.fullName, email: users.email })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(and(eq(teamMembers.eventId, eventId), isNull(teamMembers.leftAt)))
    .orderBy(asc(users.fullName));

export const findActiveMembership = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(teamMembers).where(and(eq(teamMembers.eventId, eventId), eq(teamMembers.userId, userId), isNull(teamMembers.leftAt))).limit(1))[0];

export const findActiveMembershipInTeam = async (teamId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId), isNull(teamMembers.leftAt))).limit(1))[0];

export const closeAllActiveMembers = (eventId: string, now: Date, reason: string, x: Executor = db()) =>
  x.update(teamMembers).set({ leftAt: now, leftReason: reason }).where(and(eq(teamMembers.eventId, eventId), isNull(teamMembers.leftAt)));

export const closeMember = (memberId: string, now: Date, reason: string, x: Executor = db()) =>
  x.update(teamMembers).set({ leftAt: now, leftReason: reason }).where(eq(teamMembers.id, memberId)).returning();

export const insertMember = async (v: typeof teamMembers.$inferInsert, x: Executor = db()) =>
  (await x.insert(teamMembers).values(v).returning())[0]!;

export const insertChange = (v: typeof teamChanges.$inferInsert, x: Executor = db()) =>
  x.insert(teamChanges).values(v);

export const listChanges = (eventId: string, limit = 50, x: Executor = db()) =>
  x.select().from(teamChanges).where(eq(teamChanges.eventId, eventId)).orderBy(desc(teamChanges.at)).limit(limit);
