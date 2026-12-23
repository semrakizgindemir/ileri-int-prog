import { sql } from "drizzle-orm";
import { bigint, check, index, jsonb, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { IMAGE_URL_PATTERN } from "../../lib/image-url";
import { CATEGORIES } from "../applications/schema";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const FORMATION_STATUSES = ["draft", "applied", "discarded"] as const;
export const TEAM_CHANGE_TYPES = ["created", "moved", "removed", "regenerated"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

export type FormationPreviewTeam = {
  name: string;
  members: Array<{ userId: string; category: "programmer" | "designer" }>;
};

/** Takım oluşturma ön izleme ve uygulama turları (PDF 10, tohumlu ve yeniden üretilebilir). */
export const teamFormationRuns = pgTable(
  "team_formation_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    seed: bigint("seed", { mode: "number" }).notNull(),
    params: jsonb("params").$type<{ size: number; minDesigners: number; minProgrammers: number }>().notNull(),
    status: text("status").notNull().default("draft"),
    result: jsonb("result").$type<FormationPreviewTeam[]>().notNull(),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("team_runs_one_applied_per_event").on(t.eventId).where(sql`${t.status} = 'applied'`),
    check("team_runs_status", sql`${t.status} in (${list(FORMATION_STATUSES)})`),
  ],
);

/** Takımlar. */
export const teams = pgTable(
  "teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    logoUrl: text("logo_url"),
    profile: text("profile"),
    runId: uuid("run_id").references(() => teamFormationRuns.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("teams_event_name").on(t.eventId, t.name),
    check("teams_name_len", sql`char_length(${t.name}) between 2 and 60`),
    check("teams_logo_url", sql`${t.logoUrl} is null or ${t.logoUrl} ~ ${sql.raw(`'${IMAGE_URL_PATTERN}'`)}`),
    check("teams_profile_len", sql`${t.profile} is null or char_length(${t.profile}) <= 500`),
  ],
);

/**
 * Takım üyelikleri (kabul 12).
 * Kısmi UNIQUE(event_id, user_id) WHERE left_at IS NULL: bir kişi aynı anda en fazla bir takımda aktif olabilir.
 * Ayrılan üyenin `left_at` alanı dolar; geçmiş korunur, aktif yetkiler anında düşer.
 */
export const teamMembers = pgTable(
  "team_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    roleInTeam: text("role_in_team").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    leftReason: text("left_reason"),
  },
  (t) => [
    uniqueIndex("team_members_one_active").on(t.eventId, t.userId).where(sql`${t.leftAt} is null`),
    index("team_members_team_idx").on(t.teamId, t.leftAt),
    check("team_members_role", sql`${t.roleInTeam} in (${list(CATEGORIES)})`),
  ],
);

/** Takım değişiklik geçmişi (append-only izlenebilirlik). */
export const teamChanges = pgTable(
  "team_changes",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "restrict" }),
    fromTeamId: uuid("from_team_id").references(() => teams.id, { onDelete: "set null" }),
    toTeamId: uuid("to_team_id").references(() => teams.id, { onDelete: "set null" }),
    reason: text("reason"),
    byUser: uuid("by_user").notNull().references(() => users.id, { onDelete: "restrict" }),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("team_changes_event_idx").on(t.eventId),
    check("team_changes_type", sql`${t.type} in (${list(TEAM_CHANGE_TYPES)})`),
  ],
);
