import { sql } from "drizzle-orm";
import { check, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const CERTIFICATE_KINDS = ["participant", "winner", "instructor", "jury"] as const;
export const CERTIFICATE_STATUSES = ["valid", "revoked"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

export type CertificateSnapshot = {
  fullName: string;
  eventName: string;
  eventYear: number;
  kindLabel: string;
  issuedDateTR: string;
};

/**
 * Sertifika ve belgeler (PDF 16; kabul 22).
 * `verify_code` 128-bit rastgele (tahmin edilemez, QR doğrulamada kullanılır).
 * Kısmi UNIQUE(event_id, user_id, kind) WHERE status='valid': geçerli belge tekil, iptal sonrası yeniden düzenlenebilir.
 */
export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    serial: text("serial").notNull().unique(),
    verifyCode: text("verify_code").notNull().unique(),
    status: text("status").notNull().default("valid"),
    snapshot: jsonb("snapshot").$type<CertificateSnapshot>().notNull(),
    issuedBy: uuid("issued_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    revokedBy: uuid("revoked_by").references(() => users.id, { onDelete: "restrict" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokeReason: text("revoke_reason"),
  },
  (t) => [
    uniqueIndex("certificates_one_valid").on(t.eventId, t.userId, t.kind).where(sql`${t.status} = 'valid'`),
    index("certificates_event_idx").on(t.eventId),
    check("certificates_kind", sql`${t.kind} in (${list(CERTIFICATE_KINDS)})`),
    check("certificates_status", sql`${t.status} in (${list(CERTIFICATE_STATUSES)})`),
    check("certificates_revoke_reason", sql`${t.status} <> 'revoked' or (${t.revokeReason} is not null and char_length(${t.revokeReason}) >= 5)`),
  ],
);
