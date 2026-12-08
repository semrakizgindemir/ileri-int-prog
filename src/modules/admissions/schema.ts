import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { applications, CATEGORIES } from "../applications/schema";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const OFFER_STATUSES = ["pending", "confirmed", "declined", "expired", "revoked"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/**
 * Kabul ve katılım onay teklifleri (PDF 05).
 * Kontenjan koruması transaction içinde kategori bazlı `pg_advisory_xact_lock` ile sağlanır (kabul 02).
 * E-posta gönderimi aynı transaction'da `email_outbox`'a yazılır (kabul 04).
 */
export const admissionOffers = pgTable(
  "admission_offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id").notNull().unique().references(() => applications.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    category: text("category").notNull(),
    status: text("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    invitedBy: uuid("invited_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("admission_offers_event_cat_status_idx").on(t.eventId, t.category, t.status),
    index("admission_offers_pending_exp_idx").on(t.status, t.expiresAt),
    check("admission_offers_status", sql`${t.status} in (${list(OFFER_STATUSES)})`),
    check("admission_offers_category", sql`${t.category} in (${list(CATEGORIES)})`),
  ],
);
