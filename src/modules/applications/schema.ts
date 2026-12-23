import { sql } from "drizzle-orm";
import { check, index, numeric, pgTable, smallint, text, timestamp, boolean, jsonb, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { files } from "../files/schema";
import { users } from "../identity/schema";

export const CATEGORIES = ["programmer", "designer"] as const;
export const APPLICATION_STATUSES = ["submitted", "accepted", "waitlisted", "rejected", "withdrawn"] as const;
export const STUDENT_STATUSES = ["pending", "verified", "rejected"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Fakülte/yüksekokul listesi (PDF 03: "Fakülte/bölüm listeleri"): yönetim tarafından düzenlenir, serbest metin girilmez. */
export const faculties = pgTable("faculties", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  sortOrder: smallint("sort_order").notNull().default(0),
});

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    facultyId: uuid("faculty_id").notNull().references(() => faculties.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [unique("departments_faculty_name").on(t.facultyId, t.name)],
);

export type ApplicationAnswer = { id: string; label: string; value: string };

/** Organizatörün başvuru formuna eklediği sorular (PDF 03 "dinamik alan", PDF 20). */
export const applicationQuestions = pgTable(
  "application_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    required: boolean("required").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("application_questions_event_label").on(t.eventId, t.label),
    check("application_questions_label_len", sql`char_length(${t.label}) between 2 and 200`),
  ],
);

/**
 * Başvuru. Mükerrer engeli VERİTABANINDA: UNIQUE(etkinlik, kullanıcı) ve aktif başvuruda UNIQUE(etkinlik, öğrenci no).
 * Öğrenci no / not ortalaması kişisel veridir: yalnızca sahibi ve `application.review` yetkilisi okur.
 */
export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("submitted"),
    // OBS yok: öğrenci durumu = doğrulanmış BAÜN e-postası + organizatörün transkript incelemesi (Faz 3 / dilim 3).
    studentStatus: text("student_status").notNull().default("pending"),
    fullName: text("full_name").notNull(),
    studentNo: text("student_no").notNull(),
    phone: text("phone").notNull(),
    facultyId: uuid("faculty_id").notNull().references(() => faculties.id, { onDelete: "restrict" }),
    departmentId: uuid("department_id").notNull().references(() => departments.id, { onDelete: "restrict" }),
    grade: smallint("grade").notNull(),
    gpa: numeric("gpa", { precision: 3, scale: 2 }).notNull(),
    category: text("category").notNull(),
    transcriptFileId: uuid("transcript_file_id").notNull().unique().references(() => files.id, { onDelete: "restrict" }),
    githubUsername: text("github_username"),
    portfolioUrl: text("portfolio_url"),
    experience: text("experience"),
    technologies: text("technologies"),
    motivation: text("motivation"),
    // Etkinliğe özel soruların yanıtları; soru metni de saklanır ki soru sonradan silinse bile geçmiş okunur.
    answers: jsonb("answers").$type<ApplicationAnswer[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("applications_event_user").on(t.eventId, t.userId),
    uniqueIndex("applications_event_student_no_active").on(t.eventId, t.studentNo).where(sql`${t.status} not in ('withdrawn', 'rejected')`),
    index("applications_event_status_idx").on(t.eventId, t.status),
    check("applications_status", sql`${t.status} in (${list(APPLICATION_STATUSES)})`),
    check("applications_student_status", sql`${t.studentStatus} in (${list(STUDENT_STATUSES)})`),
    check("applications_category", sql`${t.category} in (${list(CATEGORIES)})`),
    check("applications_grade", sql`${t.grade} between 0 and 6`),
    check("applications_gpa", sql`${t.gpa} between 0 and 4`),
    check("applications_student_no", sql`${t.studentNo} ~ '^[0-9]{5,15}$'`),
    check("applications_github", sql`${t.githubUsername} is null or ${t.githubUsername} ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$'`),
    check("applications_portfolio_https", sql`${t.portfolioUrl} is null or ${t.portfolioUrl} ~ '^https://[^\\s]+$'`),
    check("applications_text_len", sql`char_length(${t.fullName}) between 2 and 100 and (${t.experience} is null or char_length(${t.experience}) <= 2000) and (${t.technologies} is null or char_length(${t.technologies}) <= 500) and (${t.motivation} is null or char_length(${t.motivation}) <= 3000)`),
  ],
);
