import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const MATERIAL_KINDS = ["note", "pdf", "code", "video", "link"] as const;
export const INSTRUCTOR_ROLES = ["instructor", "assistant_instructor"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Eğitim oturumları (PDF 06). */
export const trainingSessions = pgTable(
  "training_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    location: text("location"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    plannedMinutes: integer("planned_minutes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("training_sessions_event_idx").on(t.eventId, t.startsAt),
    check("training_sessions_title_len", sql`char_length(${t.title}) between 2 and 160`),
    check("training_sessions_dates", sql`${t.endsAt} > ${t.startsAt}`),
    check("training_sessions_minutes", sql`${t.plannedMinutes} between 1 and 1440`),
  ],
);

/** Oturuma atanan eğitmenler ve yardımcı eğitmenler (çoklu atama). */
export const trainingInstructors = pgTable(
  "training_instructors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull().references(() => trainingSessions.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    role: text("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("training_instructors_session_user").on(t.sessionId, t.userId),
    check("training_instructors_role", sql`${t.role} in (${list(INSTRUCTOR_ROLES)})`),
  ],
);

/** Eğitim materyalleri (not, PDF, kod, video, bağlantı). */
export const trainingMaterials = pgTable(
  "training_materials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull().references(() => trainingSessions.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: text("kind").notNull(),
    url: text("url"),
    body: text("body"),
    uploadedBy: uuid("uploaded_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("training_materials_session_idx").on(t.sessionId),
    check("training_materials_kind", sql`${t.kind} in (${list(MATERIAL_KINDS)})`),
    check("training_materials_title_len", sql`char_length(${t.title}) between 2 and 160`),
    check("training_materials_url_https", sql`${t.url} is null or ${t.url} ~ '^https://[^\\s]+$'`),
  ],
);

/** Oturum soru-cevap kayıtları. */
export const trainingQuestions = pgTable(
  "training_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull().references(() => trainingSessions.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    question: text("question").notNull(),
    answer: text("answer"),
    answeredBy: uuid("answered_by").references(() => users.id, { onDelete: "restrict" }),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("training_questions_session_idx").on(t.sessionId),
    check("training_questions_len", sql`char_length(${t.question}) between 3 and 2000`),
  ],
);

/** Katılımcı eğitim değerlendirmesi (1–5 puan + yorum). */
export const trainingFeedback = pgTable(
  "training_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull().references(() => trainingSessions.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    rating: smallint("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("training_feedback_session_user").on(t.sessionId, t.userId),
    check("training_feedback_rating", sql`${t.rating} between 1 and 5`),
  ],
);
