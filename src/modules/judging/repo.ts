import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventMemberships, users } from "../identity/schema";
import { games, gameVersions } from "../submissions/schema";
import { teamMembers, teams } from "../teams/schema";
import { awardResults, awards, juryAssignments, juryCriteria, juryCriteriaSets, juryEvaluations, juryScores, publicVotes } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete" | "execute">;

export const lockCriteriaSet = (eventId: string, x: Executor) =>
  x.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`jury-criteria:${eventId}`}, 0))`);

export const findCriteriaSet = async (eventId: string, x: Executor = db()) =>
  (await x.select().from(juryCriteriaSets).where(eq(juryCriteriaSets.eventId, eventId)).limit(1))[0];

export const upsertCriteriaSet = async (v: typeof juryCriteriaSets.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(juryCriteriaSets)
      .values(v)
      .onConflictDoUpdate({
        target: juryCriteriaSets.eventId,
        set: {
          status: v.status,
          lockedAt: v.lockedAt,
          lockedBy: v.lockedBy,
          announceAt: v.announceAt,
          resultsPublished: v.resultsPublished,
          votingOpensAt: v.votingOpensAt,
          votingClosesAt: v.votingClosesAt,
        },
      })
      .returning()
  )[0]!;

export const listCriteria = (eventId: string, x: Executor = db()) =>
  x.select().from(juryCriteria).where(eq(juryCriteria.eventId, eventId)).orderBy(asc(juryCriteria.sortOrder), asc(juryCriteria.key));

export const replaceCriteria = async (eventId: string, items: Array<typeof juryCriteria.$inferInsert>, x: Executor = db()) => {
  await x.delete(juryCriteria).where(eq(juryCriteria.eventId, eventId));
  return x.insert(juryCriteria).values(items).returning();
};

export const hasJuryRole = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(eventMemberships).where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.userId, userId), eq(eventMemberships.role, "jury"))).limit(1)).length > 0;

export const hasAnyEventRole = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(eventMemberships).where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.userId, userId))).limit(1)).length > 0;

export const isEverMemberOfTeam = async (teamId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId))).limit(1)).length > 0;

export const findGame = async (eventId: string, gameId: string, x: Executor = db()) =>
  (await x.select().from(games).where(and(eq(games.eventId, eventId), eq(games.id, gameId))).limit(1))[0];

export const insertAssignment = async (v: typeof juryAssignments.$inferInsert, x: Executor = db()) =>
  (await x.insert(juryAssignments).values(v).onConflictDoNothing().returning())[0];

export const findAssignment = async (eventId: string, jurorId: string, gameId: string, x: Executor = db()) =>
  (await x.select().from(juryAssignments).where(and(eq(juryAssignments.eventId, eventId), eq(juryAssignments.jurorId, jurorId), eq(juryAssignments.gameId, gameId))).limit(1))[0];

export const findAssignmentById = async (eventId: string, assignmentId: string, x: Executor = db()) =>
  (await x.select().from(juryAssignments).where(and(eq(juryAssignments.eventId, eventId), eq(juryAssignments.id, assignmentId))).limit(1))[0];

export const deleteAssignment = async (eventId: string, assignmentId: string, x: Executor = db()) =>
  (await x.delete(juryAssignments).where(and(eq(juryAssignments.eventId, eventId), eq(juryAssignments.id, assignmentId))).returning())[0];

export const listAssignmentsForJuror = (eventId: string, jurorId: string, x: Executor = db()) =>
  x
    .select({ assignment: juryAssignments, game: games, teamName: teams.name, entryPath: gameVersions.entryPath })
    .from(juryAssignments)
    .innerJoin(games, eq(juryAssignments.gameId, games.id))
    .innerJoin(teams, eq(games.teamId, teams.id))
    .leftJoin(gameVersions, eq(games.finalVersionId, gameVersions.id))
    .where(and(eq(juryAssignments.eventId, eventId), eq(juryAssignments.jurorId, jurorId)));

export const listAllAssignmentsForEvent = (eventId: string, x: Executor = db()) =>
  x
    .select({ assignment: juryAssignments, jurorName: users.fullName, jurorEmail: users.email, gameTitle: games.title, teamName: teams.name })
    .from(juryAssignments)
    .innerJoin(users, eq(juryAssignments.jurorId, users.id))
    .innerJoin(games, eq(juryAssignments.gameId, games.id))
    .innerJoin(teams, eq(games.teamId, teams.id))
    .where(eq(juryAssignments.eventId, eventId));

export const listEvaluationsForJuror = (eventId: string, jurorId: string, x: Executor = db()) =>
  x.select().from(juryEvaluations).where(and(eq(juryEvaluations.eventId, eventId), eq(juryEvaluations.jurorId, jurorId)));

export const findPublicVote = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(publicVotes).where(and(eq(publicVotes.eventId, eventId), eq(publicVotes.userId, userId))).limit(1))[0];

export const findEvaluationById = async (evaluationId: string, x: Executor = db()) =>
  (await x.select().from(juryEvaluations).where(eq(juryEvaluations.id, evaluationId)).limit(1))[0];

export const findEvaluation = async (gameId: string, jurorId: string, x: Executor = db()) =>
  (await x.select().from(juryEvaluations).where(and(eq(juryEvaluations.gameId, gameId), eq(juryEvaluations.jurorId, jurorId))).limit(1))[0];

export const upsertEvaluation = async (v: typeof juryEvaluations.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(juryEvaluations)
      .values(v)
      .onConflictDoUpdate({
        target: [juryEvaluations.gameId, juryEvaluations.jurorId],
        set: { feedback: v.feedback, updatedAt: new Date() },
      })
      .returning()
  )[0]!;

export const upsertScore = (evaluationId: string, criterionId: string, score: string, x: Executor = db()) =>
  x
    .insert(juryScores)
    .values({ evaluationId, criterionId, score })
    .onConflictDoUpdate({ target: [juryScores.evaluationId, juryScores.criterionId], set: { score } });

export const listScoresForEvaluations = (evalIds: string[], x: Executor = db()) =>
  evalIds.length === 0 ? Promise.resolve([]) : x.select().from(juryScores).where(inArray(juryScores.evaluationId, evalIds));

export const listApprovedEvaluationsForEvent = (eventId: string, x: Executor = db()) =>
  x.select().from(juryEvaluations).where(and(eq(juryEvaluations.eventId, eventId), eq(juryEvaluations.status, "approved")));

export const listAllEvaluationsForEvent = (eventId: string, x: Executor = db()) =>
  x.select().from(juryEvaluations).where(eq(juryEvaluations.eventId, eventId));

export const listApprovedFeedbackForGame = (eventId: string, gameId: string, x: Executor = db()) =>
  x
    .select({ feedback: juryEvaluations.feedback, approvedAt: juryEvaluations.approvedAt })
    .from(juryEvaluations)
    .where(and(eq(juryEvaluations.eventId, eventId), eq(juryEvaluations.gameId, gameId), eq(juryEvaluations.status, "approved")))
    .orderBy(asc(juryEvaluations.approvedAt));

export const listFinalizedGamesForEvent = (eventId: string, x: Executor = db()) =>
  x
    .select({ game: games, teamName: teams.name })
    .from(games)
    .innerJoin(teams, eq(games.teamId, teams.id))
    .where(and(eq(games.eventId, eventId), sql`${games.finalVersionId} is not null`));

/** Sayaçsız COUNT(*) GROUP BY game_id: eş zamanlı oylarda %100 tutarlı (kabul 24). */
export const countPublicVotesByGame = async (eventId: string, x: Executor = db()) => {
  const rows = await x
    .select({ gameId: publicVotes.gameId, n: sql<string>`count(*)` })
    .from(publicVotes)
    .where(eq(publicVotes.eventId, eventId))
    .groupBy(publicVotes.gameId);
  return new Map(rows.map((r) => [r.gameId, Number(r.n)]));
};

export const insertAward = async (v: typeof awards.$inferInsert, x: Executor = db()) =>
  (await x.insert(awards).values(v).returning())[0]!;

export const insertAwardResult = async (v: typeof awardResults.$inferInsert, x: Executor = db()) =>
  (await x.insert(awardResults).values(v).onConflictDoNothing().returning())[0];

export const listAwardsWithResults = async (eventId: string, x: Executor = db()) => {
  const [aw, res] = await Promise.all([
    x.select().from(awards).where(eq(awards.eventId, eventId)).orderBy(asc(awards.sortOrder)),
    x
      .select({ result: awardResults, gameTitle: games.title })
      .from(awardResults)
      .innerJoin(awards, eq(awardResults.awardId, awards.id))
      .innerJoin(games, eq(awardResults.gameId, games.id))
      .where(eq(awards.eventId, eventId)),
  ]);
  return aw.map((a) => ({ ...a, winners: res.filter((r) => r.result.awardId === a.id) }));
};
