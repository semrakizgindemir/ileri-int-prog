import { sql } from "drizzle-orm";
import { check, index, integer, numeric, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";
import { INSTRUCTOR_ROLES, trainingSessions } from "../training/schema";

export const PAYROLL_STATUSES = ["pending", "approved", "paid"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Kişi veya oturum bazlı özel saatlik ücret tarifesi (PDF 07 + 20). */
export const payrollRates = pgTable(
  "payroll_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    hourlyRate: numeric("hourly_rate", { precision: 10, scale: 2 }).notNull(),
    updatedBy: uuid("updated_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("payroll_rates_event_user").on(t.eventId, t.userId),
    check("payroll_rates_nonneg", sql`${t.hourlyRate} >= 0`),
  ],
);

/**
 * Eğitmen ve yardımcı eğitmen hakediş kayıtları (PDF 07).
 * Kabul 16: 'approved' veya 'paid' durumundaki hakediş doğrudan değiştirilemez; yalnızca `payroll_adjustments` ile düzeltilir.
 * Kabul 18: Eğitmen yalnızca kendi `user_id` kayıtlarını okuyabilir.
 */
export const payrollEntries = pgTable(
  "payroll_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").notNull().references(() => trainingSessions.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    role: text("role").notNull(),
    plannedMinutes: integer("planned_minutes").notNull(),
    actualMinutes: integer("actual_minutes").notNull(),
    hourlyRate: numeric("hourly_rate", { precision: 10, scale: 2 }).notNull(),
    grossAmount: numeric("gross_amount", { precision: 12, scale: 2 }).notNull(),
    status: text("status").notNull().default("pending"),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "restrict" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paymentRef: text("payment_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("payroll_entries_session_user").on(t.sessionId, t.userId),
    index("payroll_entries_event_user_idx").on(t.eventId, t.userId),
    check("payroll_entries_role", sql`${t.role} in (${list(INSTRUCTOR_ROLES)})`),
    check("payroll_entries_status", sql`${t.status} in (${list(PAYROLL_STATUSES)})`),
    check("payroll_entries_minutes", sql`${t.plannedMinutes} >= 0 and ${t.actualMinutes} >= 0`),
    check("payroll_entries_amounts", sql`${t.hourlyRate} >= 0 and ${t.grossAmount} >= 0`),
  ],
);

/** Onaylı hakedişlere ilişkin denetimli düzeltme kayıtları (kabul 16, 17). Silinmez, üzerine yazılmaz. */
export const payrollAdjustments = pgTable(
  "payroll_adjustments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id").notNull().references(() => payrollEntries.id, { onDelete: "restrict" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    deltaMinutes: integer("delta_minutes").notNull(),
    deltaAmount: numeric("delta_amount", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("payroll_adjustments_entry_idx").on(t.entryId),
    check("payroll_adjustments_reason_len", sql`char_length(${t.reason}) between 5 and 500`),
  ],
);
