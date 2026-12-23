import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { teams } from "../teams/schema";
import { gameFinalizations, games, gameVersions } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete" | "execute">;

export const lockGame = (gameId: string, x: Executor) =>
  x.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`submission:${gameId}`}, 0))`);

export const findGameByTeam = async (eventId: string, teamId: string, x: Executor = db()) =>
  (await x.select().from(games).where(and(eq(games.eventId, eventId), eq(games.teamId, teamId))).limit(1))[0];

export const findGameById = async (eventId: string, gameId: string, x: Executor = db()) =>
  (await x.select().from(games).where(and(eq(games.eventId, eventId), eq(games.id, gameId))).limit(1))[0];

export const findPublishedGameBySlug = async (slug: string, x: Executor = db()) =>
  (
    await x
      .select({ game: games, teamName: teams.name, teamLogoUrl: teams.logoUrl, teamProfile: teams.profile })
      .from(games)
      .innerJoin(teams, eq(games.teamId, teams.id))
      .where(and(eq(games.slug, slug), eq(games.status, "published")))
      .limit(1)
  )[0];

export const listEventGames = (eventId: string, x: Executor = db()) =>
  x
    .select({ game: games, teamName: teams.name })
    .from(games)
    .innerJoin(teams, eq(games.teamId, teams.id))
    .where(eq(games.eventId, eventId))
    .orderBy(desc(games.updatedAt));

export const insertGame = async (v: typeof games.$inferInsert, x: Executor = db()) =>
  (await x.insert(games).values(v).returning())[0]!;

export const updateGame = async (id: string, v: Partial<typeof games.$inferInsert>, x: Executor = db()) =>
  (await x.update(games).set({ ...v, updatedAt: new Date() }).where(eq(games.id, id)).returning())[0];

export const nextVersionNo = async (gameId: string, x: Executor = db()) => {
  const row = (await x.select({ n: sql<string>`coalesce(max(${gameVersions.versionNo}), 0)` }).from(gameVersions).where(eq(gameVersions.gameId, gameId)))[0];
  return Number(row?.n ?? 0) + 1;
};

export const insertVersion = async (v: typeof gameVersions.$inferInsert, x: Executor = db()) =>
  (await x.insert(gameVersions).values(v).returning())[0]!;

export const listVersions = (gameId: string, x: Executor = db()) =>
  x.select().from(gameVersions).where(eq(gameVersions.gameId, gameId)).orderBy(desc(gameVersions.versionNo));

export const findVersion = async (versionId: string, x: Executor = db()) =>
  (await x.select().from(gameVersions).where(eq(gameVersions.id, versionId)).limit(1))[0];

export const findPublishedVersion = async (versionId: string, x: Executor = db()) =>
  (
    await x
      .select({ version: gameVersions, game: games })
      .from(gameVersions)
      .innerJoin(games, eq(gameVersions.gameId, games.id))
      .where(and(eq(gameVersions.id, versionId), eq(gameVersions.buildStatus, "ready"), eq(games.status, "published")))
      .limit(1)
  )[0];

export const findReadyVersion = async (versionId: string, x: Executor = db()) =>
  (
    await x
      .select({ version: gameVersions, game: games })
      .from(gameVersions)
      .innerJoin(games, eq(gameVersions.gameId, games.id))
      .where(and(eq(gameVersions.id, versionId), eq(gameVersions.buildStatus, "ready")))
      .limit(1)
  )[0];

export const insertFinalization = (v: typeof gameFinalizations.$inferInsert, x: Executor = db()) =>
  x.insert(gameFinalizations).values(v);
