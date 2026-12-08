import { sql } from "drizzle-orm";
import { boolean, check, index, integer, numeric, pgTable, primaryKey, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";
import { games } from "../submissions/schema";

export const CRITERIA_SET_STATUSES = ["draft", "locked"] as const;
export const EVAL_STATUSES = ["draft", "approved"] as const;
export const AWARD_KINDS = ["overall_rank", "criterion", "public_favorite", "special"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Etkinlik jüri kriter seti durumu ve sonuç açıklama zamanı (PDF 13, kabul 15). */
export const juryCriteriaSets = pgTable(
  "jury_criteria_sets",
  {
    eventId: uuid("event_id").primaryKey().references(() => events.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("draft"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: uuid("locked_by").references(() => users.id, { onDelete: "restrict" }),
    announceAt: timestamp("announce_at", { withTimezone: true }),
    resultsPublished: boolean("results_published").notNull().default(false),
    votingOpensAt: timestamp("voting_opens_at", { withTimezone: true }),
    votingClosesAt: timestamp("voting_closes_at", { withTimezone: true }),
  },
  (t) => [check("jury_sets_status", sql`${t.status} in (${list(CRITERIA_SET_STATUSES)})`)],
);

/** Dinamik jüri kriterleri (aktif ağırlıklar toplamı = 100 zorunluluğu, kabul 15). */
export const juryCriteria = pgTable(
  "jury_criteria",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    label: text("label").notNull(),
    weight: smallint("weight").notNull(),
    minScore: smallint("min_score").notNull().default(0),
    maxScore: smallint("max_score").notNull().default(10),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("jury_criteria_event_key").on(t.eventId, t.key),
    check("jury_criteria_weight", sql`${t.weight} between 1 and 100`),
    check("jury_criteria_range", sql`${t.maxScore} > ${t.minScore} and ${t.minScore} >= 0 and ${t.maxScore} <= 100`),
  ],
);

/** Jüri → oyun atamaları (çıkar çatışması kontrolü serviste). */
export const juryAssignments = pgTable(
  "jury_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    jurorId: uuid("juror_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("jury_assignments_juror_game").on(t.jurorId, t.gameId)],
);

/**
 * Jüri değerlendirmesi (taslak → onaylı).
 * Kabul 14: Yalnızca kendi `juror_id` sahibi düzenler; onaylandıktan sonra DB tetikleyicisiyle kilitlenir.
 */
export const juryEvaluations = pgTable(
  "jury_evaluations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
    jurorId: uuid("juror_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("draft"),
    feedback: text("feedback"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("jury_eval_game_juror").on(t.gameId, t.jurorId),
    check("jury_eval_status", sql`${t.status} in (${list(EVAL_STATUSES)})`),
  ],
);

/** Kriter bazlı jüri puanları. Onaylı değerlendirmede DB tetikleyicisiyle değişmez. */
export const juryScores = pgTable(
  "jury_scores",
  {
    evaluationId: uuid("evaluation_id").notNull().references(() => juryEvaluations.id, { onDelete: "cascade" }),
    criterionId: uuid("criterion_id").notNull().references(() => juryCriteria.id, { onDelete: "restrict" }),
    score: numeric("score", { precision: 5, scale: 2 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.evaluationId, t.criterionId] })],
);

/** Ödül tanımları ve sonuçları. */
export const awards = pgTable(
  "awards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    rankN: integer("rank_n"),
    criterionId: uuid("criterion_id").references(() => juryCriteria.id, { onDelete: "set null" }),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [check("awards_kind", sql`${t.kind} in (${list(AWARD_KINDS)})`)],
);

export const awardResults = pgTable(
  "award_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    awardId: uuid("award_id").notNull().references(() => awards.id, { onDelete: "cascade" }),
    gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
    place: integer("place"),
    note: text("note"),
  },
  (t) => [unique("award_results_award_game").on(t.awardId, t.gameId)],
);

/**
 * Halk favorisi oylaması (PDF 13, kabul 24).
 * Etkinlik başına 1 oy: DB `UNIQUE(event_id, user_id)` + sayaçsız `COUNT(*) GROUP BY game_id`.
 * Eş zamanlı oylarda kayıp güncelleme veya mükerrer oy imkânsızdır.
 */
export const publicVotes = pgTable(
  "public_votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
    votedAt: timestamp("voted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("public_votes_event_user").on(t.eventId, t.userId),
    index("public_votes_event_game_idx").on(t.eventId, t.gameId),
  ],
);
