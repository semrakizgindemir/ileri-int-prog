import { sql } from "drizzle-orm";
import { bigint, check, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";
import { trainingSessions } from "../training/schema";

export const ATTENDANCE_STATUSES = ["present", "late", "excused", "absent"] as const;
export const ATTENDANCE_METHODS = ["manual", "qr"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/**
 * Oturum bazlı yoklama kaydı (PDF 08).
 * Mükerrer yoklama engeli VERİTABANINDA: UNIQUE(session_id, user_id) (kabul 09).
 */
export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").notNull().references(() => trainingSessions.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    status: text("status").notNull(),
    method: text("method").notNull(),
    note: text("note"),
    recordedBy: uuid("recorded_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("attendance_session_user").on(t.sessionId, t.userId),
    index("attendance_event_user_idx").on(t.eventId, t.userId),
    check("attendance_status", sql`${t.status} in (${list(ATTENDANCE_STATUSES)})`),
    check("attendance_method", sql`${t.method} in (${list(ATTENDANCE_METHODS)})`),
  ],
);

/** Yoklama değişiklik geçmişi (PDF 08). */
export const attendanceHistory = pgTable(
  "attendance_history",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    recordId: uuid("record_id").notNull().references(() => attendanceRecords.id, { onDelete: "cascade" }),
    previousStatus: text("previous_status"),
    newStatus: text("new_status").notNull(),
    changedBy: uuid("changed_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    reason: text("reason"),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attendance_history_record_idx").on(t.recordId)],
);
