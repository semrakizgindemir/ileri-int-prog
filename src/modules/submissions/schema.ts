import { sql } from "drizzle-orm";
import { bigint, check, index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { IMAGE_URL_PATTERN } from "../../lib/image-url";
import { events } from "../events/schema";
import { users } from "../identity/schema";
import { teams } from "../teams/schema";

export const GAME_STATUSES = ["draft", "submitted", "approved", "rejected", "published"] as const;
export const VERSION_KINDS = ["html5", "download"] as const;
export const BUILD_STATUSES = ["pending", "ready", "rejected"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Takımın oyun kaydı (PDF 12). Her takımın etkinlikte tek oyun kaydı vardır. */
export const games = pgTable(
  "games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").notNull().unique().references(() => teams.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    genre: text("genre"),
    engine: text("engine"),
    githubUrl: text("github_url"),
    technologies: text("technologies"),
    howToPlay: text("how_to_play"),
    memberTasks: text("member_tasks"),
    coverUrl: text("cover_url"),
    screenshots: jsonb("screenshots").$type<string[]>().notNull().default([]),
    videoUrl: text("video_url"),
    downloadUrl: text("download_url"),
    status: text("status").notNull().default("draft"),
    finalVersionId: uuid("final_version_id"),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("games_event_status_idx").on(t.eventId, t.status),
    check("games_status", sql`${t.status} in (${list(GAME_STATUSES)})`),
    check("games_title_len", sql`char_length(${t.title}) between 2 and 80`),
    check("games_cover_url", sql`${t.coverUrl} is null or ${t.coverUrl} ~ ${sql.raw(`'${IMAGE_URL_PATTERN}'`)}`),
    check("games_links_https", sql`(${t.videoUrl} is null or ${t.videoUrl} ~ '^https://[^[:space:]]+$') and (${t.downloadUrl} is null or ${t.downloadUrl} ~ '^https://[^[:space:]]+$')`),
    check("games_screenshots_max", sql`jsonb_array_length(${t.screenshots}) <= 6`),
    check("games_slug_fmt", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

/** Sürümlü oyun teslimleri (kabul 13 & 23). */
export const gameVersions = pgTable(
  "game_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
    versionNo: integer("version_no").notNull(),
    kind: text("kind").notNull(),
    notes: text("notes"),
    entryPath: text("entry_path"),
    storagePrefix: text("storage_prefix").notNull(),
    fileCount: integer("file_count").notNull().default(0),
    totalBytes: integer("total_bytes").notNull().default(0),
    buildStatus: text("build_status").notNull().default("pending"),
    buildError: text("build_error"),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("game_versions_game_no").on(t.gameId, t.versionNo),
    check("game_versions_kind", sql`${t.kind} in (${list(VERSION_KINDS)})`),
    check("game_versions_build", sql`${t.buildStatus} in (${list(BUILD_STATUSES)})`),
  ],
);

/** Jüriye kesinleştirilen sürüm geçmişi (append-only). */
export const gameFinalizations = pgTable(
  "game_finalizations",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
    versionId: uuid("version_id").notNull().references(() => gameVersions.id, { onDelete: "restrict" }),
    finalizedBy: uuid("finalized_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("game_finalizations_game_idx").on(t.gameId)],
);
