import { boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const emailStatus = pgEnum("email_status", ["pending", "sending", "sent", "failed"]);
export const ANNOUNCEMENT_STATUSES = ["draft", "scheduled", "sent", "cancelled"] as const;
export const NOTIFICATION_KINDS = ["announcement", "reminder", "system"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

// E-posta kuyruğu (outbox): gönderim durumu izlenir, başarısızlar yeniden denenir (PDF 05, 14).
// DİKKAT: payload'a SIR (parola, ham jeton) yazılmaz; jeton gönderim anında üretilir (bkz. templates.ts).
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    toEmail: text("to_email").notNull(),
    template: text("template").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: emailStatus("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_outbox_due_idx").on(t.status, t.nextAttemptAt), check("email_outbox_attempts_nonneg", sql`${t.attempts} >= 0`)],
);

/** Rol/etkinlik bazlı planlı duyurular (PDF 14). */
export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    audienceRoles: jsonb("audience_roles").$type<string[]>().notNull().default([]),
    publishAt: timestamp("publish_at", { withTimezone: true }).notNull().defaultNow(),
    status: text("status").notNull().default("scheduled"),
    sendEmail: boolean("send_email").notNull().default(false),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("announcements_event_idx").on(t.eventId, t.publishAt),
    check("announcements_status", sql`${t.status} in (${list(ANNOUNCEMENT_STATUSES)})`),
    check("announcements_title_len", sql`char_length(${t.title}) between 2 and 120`),
  ],
);

/** Uygulama içi bildirimler: UNIQUE(user_id, kind, source_id) ile yinelenen dağıtım engellenir. */
export const inAppNotifications = pgTable(
  "in_app_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("in_app_notif_unique_delivery").on(t.userId, t.kind, t.sourceId),
    index("in_app_notif_user_idx").on(t.userId, t.readAt, t.createdAt),
    check("in_app_notif_kind", sql`${t.kind} in (${list(NOTIFICATION_KINDS)})`),
  ],
);

/** Yönetici tarafından değiştirilen e-posta şablonları; satır yoksa koddaki varsayılan metin kullanılır. */
export const emailTemplates = pgTable("email_templates", {
  key: text("key").primaryKey(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  updatedBy: uuid("updated_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
