import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";
import { teams } from "../teams/schema";

export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export const SUPPORT_CATEGORIES = ["technical", "rules", "other"] as const;
export const SUPPORT_STATUSES = ["open", "answered", "closed"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/**
 * Yarışma teması ve zamanlı açılış kapısı (PDF 11, kabul 11).
 * `reveal_at` geçmeden sunucuda organizatör dışında kimseye dönmez.
 */
export const jamThemes = pgTable(
  "jam_themes",
  {
    eventId: uuid("event_id").primaryKey().references(() => events.id, { onDelete: "cascade" }),
    theme: text("theme").notNull(),
    revealAt: timestamp("reveal_at", { withTimezone: true }).notNull(),
    setBy: uuid("set_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("jam_themes_len", sql`char_length(${t.theme}) between 2 and 200`)],
);

/** Game Jam teslim son tarihi ve etkinlik geneli süre uzatma kaydı (K6, kabul 13). */
export const jamDeadlines = pgTable(
  "jam_deadlines",
  {
    eventId: uuid("event_id").primaryKey().references(() => events.id, { onDelete: "cascade" }),
    submissionDeadline: timestamp("submission_deadline", { withTimezone: true }).notNull(),
    extendedDeadline: timestamp("extended_deadline", { withTimezone: true }),
    extendedBy: uuid("extended_by").references(() => users.id, { onDelete: "restrict" }),
    extendedReason: text("extended_reason"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("jam_deadlines_extended_after", sql`${t.extendedDeadline} is null or ${t.extendedDeadline} > ${t.submissionDeadline}`),
  ],
);

/** Takım görev panosu (yalnız aktif takım üyeleri yazar). */
export const teamTasks = pgTable(
  "team_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull().default("todo"),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("team_tasks_team_idx").on(t.teamId),
    check("team_tasks_status", sql`${t.status} in (${list(TASK_STATUSES)})`),
    check("team_tasks_title_len", sql`char_length(${t.title}) between 1 and 120`),
  ],
);

/** Takım geliştirme günlüğü (devlog — ekleme bazlı). */
export const devlogEntries = pgTable(
  "devlog_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("devlog_team_idx").on(t.teamId, t.createdAt),
    check("devlog_body_len", sql`char_length(${t.body}) between 2 and 2000`),
  ],
);

/** Takım GitHub depo bağlantısı. */
export const teamLinks = pgTable(
  "team_links",
  {
    teamId: uuid("team_id").primaryKey().references(() => teams.id, { onDelete: "cascade" }),
    githubRepoUrl: text("github_repo_url").notNull(),
    updatedBy: uuid("updated_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("team_links_github_https", sql`${t.githubRepoUrl} ~ '^https://github\\.com/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+/?$'`)],
);

/** Destek talepleri. */
export const supportRequests = pgTable(
  "support_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    category: text("category").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull().default("open"),
    answer: text("answer"),
    answeredBy: uuid("answered_by").references(() => users.id, { onDelete: "restrict" }),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("support_event_idx").on(t.eventId, t.status),
    check("support_category", sql`${t.category} in (${list(SUPPORT_CATEGORIES)})`),
    check("support_status", sql`${t.status} in (${list(SUPPORT_STATUSES)})`),
  ],
);
