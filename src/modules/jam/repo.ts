import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "../identity/schema";
import { games } from "../submissions/schema";
import { devlogEntries, jamDeadlines, jamThemes, supportRequests, teamLinks, teamTasks } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;

export const findTheme = async (eventId: string, x: Executor = db()) =>
  (await x.select().from(jamThemes).where(eq(jamThemes.eventId, eventId)).limit(1))[0];

export const upsertTheme = async (v: typeof jamThemes.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(jamThemes)
      .values(v)
      .onConflictDoUpdate({ target: jamThemes.eventId, set: { theme: v.theme, revealAt: v.revealAt, setBy: v.setBy, updatedAt: new Date() } })
      .returning()
  )[0]!;

export const findDeadline = async (eventId: string, x: Executor = db()) =>
  (await x.select().from(jamDeadlines).where(eq(jamDeadlines.eventId, eventId)).limit(1))[0];

export const upsertDeadline = async (v: typeof jamDeadlines.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(jamDeadlines)
      .values(v)
      .onConflictDoUpdate({
        target: jamDeadlines.eventId,
        set: {
          submissionDeadline: v.submissionDeadline,
          extendedDeadline: v.extendedDeadline,
          extendedBy: v.extendedBy,
          extendedReason: v.extendedReason,
          updatedAt: new Date(),
        },
      })
      .returning()
  )[0]!;

export const listTeamTasks = (teamId: string, x: Executor = db()) =>
  x.select().from(teamTasks).where(eq(teamTasks.teamId, teamId)).orderBy(asc(teamTasks.createdAt));

export const insertTeamTask = async (v: typeof teamTasks.$inferInsert, x: Executor = db()) =>
  (await x.insert(teamTasks).values(v).returning())[0]!;

export const updateTeamTaskStatus = async (teamId: string, taskId: string, status: string, x: Executor = db()) =>
  (await x.update(teamTasks).set({ status, updatedAt: new Date() }).where(and(eq(teamTasks.id, taskId), eq(teamTasks.teamId, teamId))).returning())[0];

export const deleteTeamTask = async (teamId: string, taskId: string, x: Executor = db()) =>
  (await x.delete(teamTasks).where(and(eq(teamTasks.id, taskId), eq(teamTasks.teamId, teamId))).returning())[0];

export const listDevlogs = (teamId: string, x: Executor = db()) =>
  x
    .select({ entry: devlogEntries, authorName: users.fullName })
    .from(devlogEntries)
    .innerJoin(users, eq(devlogEntries.authorId, users.id))
    .where(eq(devlogEntries.teamId, teamId))
    .orderBy(desc(devlogEntries.createdAt));

export const insertDevlog = async (v: typeof devlogEntries.$inferInsert, x: Executor = db()) =>
  (await x.insert(devlogEntries).values(v).returning())[0]!;

export const findTeamLink = async (teamId: string, x: Executor = db()) =>
  (await x.select().from(teamLinks).where(eq(teamLinks.teamId, teamId)).limit(1))[0];

export const upsertTeamLink = async (v: typeof teamLinks.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(teamLinks)
      .values(v)
      .onConflictDoUpdate({ target: teamLinks.teamId, set: { githubRepoUrl: v.githubRepoUrl, updatedBy: v.updatedBy, updatedAt: new Date() } })
      .returning()
  )[0]!;

export const listSupportForTeam = (eventId: string, teamId: string, x: Executor = db()) =>
  x.select().from(supportRequests).where(and(eq(supportRequests.eventId, eventId), eq(supportRequests.teamId, teamId))).orderBy(desc(supportRequests.createdAt));

export const listSupportForEvent = (eventId: string, x: Executor = db()) =>
  x.select().from(supportRequests).where(eq(supportRequests.eventId, eventId)).orderBy(desc(supportRequests.createdAt));

export const insertSupport = async (v: typeof supportRequests.$inferInsert, x: Executor = db()) =>
  (await x.insert(supportRequests).values(v).returning())[0]!;

export const answerSupport = async (eventId: string, requestId: string, answer: string, answeredBy: string, x: Executor = db()) =>
  (
    await x
      .update(supportRequests)
      .set({ answer, answeredBy, answeredAt: new Date(), status: "answered" })
      .where(and(eq(supportRequests.id, requestId), eq(supportRequests.eventId, eventId)))
      .returning()
  )[0];

export const closeSupport = async (eventId: string, requestId: string, x: Executor = db()) =>
  (
    await x
      .update(supportRequests)
      .set({ status: "closed" })
      .where(and(eq(supportRequests.id, requestId), eq(supportRequests.eventId, eventId)))
      .returning()
  )[0];

export const listTasksByTeamIds = (teamIds: string[], x: Executor = db()) =>
  teamIds.length === 0
    ? Promise.resolve([])
    : x.select({ teamId: teamTasks.teamId, status: teamTasks.status }).from(teamTasks).where(inArray(teamTasks.teamId, teamIds));

export const listDevlogStatsByTeamIds = (teamIds: string[], x: Executor = db()) =>
  teamIds.length === 0
    ? Promise.resolve([])
    : x
        .select({
          teamId: devlogEntries.teamId,
          count: sql<string>`count(*)`,
          lastAt: sql<Date | null>`max(${devlogEntries.createdAt})`,
        })
        .from(devlogEntries)
        .where(inArray(devlogEntries.teamId, teamIds))
        .groupBy(devlogEntries.teamId);

export const listTeamLinksByTeamIds = (teamIds: string[], x: Executor = db()) =>
  teamIds.length === 0 ? Promise.resolve([]) : x.select().from(teamLinks).where(inArray(teamLinks.teamId, teamIds));

export const listGamesByTeamIds = (eventId: string, teamIds: string[], x: Executor = db()) =>
  teamIds.length === 0
    ? Promise.resolve([])
    : x
        .select({
          teamId: games.teamId,
          title: games.title,
          status: games.status,
          finalVersionId: games.finalVersionId,
        })
        .from(games)
        .where(and(eq(games.eventId, eventId), inArray(games.teamId, teamIds)));
