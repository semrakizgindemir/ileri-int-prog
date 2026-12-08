import { check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const emailStatus = pgEnum("email_status", ["pending", "sending", "sent", "failed"]);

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
