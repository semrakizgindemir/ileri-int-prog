import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, numeric, pgTable, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { applications } from "../applications/schema";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const DECISION_VALUES = ["accepted", "waitlisted", "rejected"] as const;
export const GITHUB_STATUSES = ["ok", "error", "not_found"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Etkinliğe özel dinamik değerlendirme kriterleri ve ağırlıkları (PDF 04 + 20). */
export const selectionCriteria = pgTable(
  "selection_criteria",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    weight: smallint("weight").notNull(),
    maxScore: smallint("max_score").notNull().default(100),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("selection_criteria_event_name").on(t.eventId, t.name),
    check("selection_criteria_name_len", sql`char_length(${t.name}) between 2 and 100`),
    check("selection_criteria_weight", sql`${t.weight} between 1 and 100`),
    check("selection_criteria_max_score", sql`${t.maxScore} between 1 and 100`),
    check("selection_criteria_sort", sql`${t.sortOrder} between 0 and 1000`),
  ],
);

/** Her organizatörün bağımsız başvuru puanı ve özel notu (PDF 04). Özel not adaya asla gösterilmez. */
export const applicationEvaluations = pgTable(
  "application_evaluations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    evaluatorUserId: uuid("evaluator_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    scores: jsonb("scores").$type<Record<string, number>>().notNull(),
    totalScore: numeric("total_score", { precision: 5, scale: 2 }).notNull(),
    privateNote: text("private_note"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("app_eval_app_evaluator").on(t.applicationId, t.evaluatorUserId),
    index("app_eval_app_idx").on(t.applicationId),
    check("app_eval_total_score", sql`${t.totalScore} between 0 and 100`),
    check("app_eval_note_len", sql`${t.privateNote} is null or char_length(${t.privateNote}) <= 2000`),
  ],
);

/**
 * GitHub API değerlendirme önbelleği (PDF 04 + kabul 21).
 * Kesinti/hata durumunda status='error' kaydedilir; ana değerlendirme ve sıralama akışı düşmez.
 */
export const githubSnapshots = pgTable(
  "github_snapshots",
  {
    applicationId: uuid("application_id").primaryKey().references(() => applications.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    status: text("status").notNull(),
    publicRepos: integer("public_repos"),
    followers: integer("followers"),
    totalStars: integer("total_stars"),
    topLanguages: jsonb("top_languages").$type<string[]>(),
    computedScore: smallint("computed_score"),
    errorMessage: text("error_message"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("github_snap_status", sql`${t.status} in (${list(GITHUB_STATUSES)})`),
    check("github_snap_score", sql`${t.computedScore} is null or ${t.computedScore} between 0 and 100`),
  ],
);

/** Asil / yedek / ret seçim kararları. Manuel seçimde gerekçe veritabanı kısıtıyla da zorunludur (PDF 04). */
export const selectionDecisions = pgTable(
  "selection_decisions",
  {
    applicationId: uuid("application_id").primaryKey().references(() => applications.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    decision: text("decision").notNull(),
    rankOrder: integer("rank_order"),
    isManual: boolean("is_manual").notNull().default(false),
    reason: text("reason"),
    decidedBy: uuid("decided_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("selection_decisions_event_idx").on(t.eventId, t.decision, t.rankOrder),
    check("selection_decision_value", sql`${t.decision} in (${list(DECISION_VALUES)})`),
    check("selection_decision_manual_reason", sql`not ${t.isManual} or (${t.reason} is not null and char_length(${t.reason}) >= 5)`),
    check("selection_decision_reason_len", sql`${t.reason} is null or char_length(${t.reason}) <= 1000`),
  ],
);
