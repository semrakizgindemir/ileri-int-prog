import { sql } from "drizzle-orm";
import {
  boolean, check, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";
import { events } from "../events/schema";

export const eventRole = pgEnum("event_role", [
  "organizer", "instructor", "assistant_instructor", "jury", "participant", "applicant",
]);
export const tokenPurpose = pgEnum("token_purpose", ["activation", "password_reset"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Uygulama e-postayı küçük harfe çevirir; CHECK ile veritabanı da zorlar (mükerrer hesap engeli).
    email: text("email").notNull().unique(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    // Aktivasyon bağlantısı kullanılana kadar null: parolasız hesapla giriş yapılamaz.
    passwordHash: text("password_hash"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    isSystemAdmin: boolean("is_system_admin").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("users_email_lowercase", sql`${t.email} = lower(${t.email})`)],
);

// Aynı kişi aynı etkinlikte birden çok rol, farklı etkinliklerde farklı roller taşıyabilir.
export const eventMemberships = pgTable(
  "event_memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "restrict" }),
    role: eventRole("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("event_memberships_user_event_role").on(t.userId, t.eventId, t.role), index("event_memberships_event_idx").on(t.eventId)],
);

// Oturum jetonunun kendisi saklanmaz, yalnızca SHA-256 özeti: veritabanı sızsa bile oturum çalınamaz.
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    tokenHash: text("token_hash").notNull().unique(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// Aktivasyon / şifre sıfırlama: tek kullanımlık, süreli, yalnızca özeti saklanır.
export const oneTimeTokens = pgTable(
  "one_time_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    purpose: tokenPurpose("purpose").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("one_time_tokens_user_idx").on(t.userId, t.purpose)],
);

// Hız sınırı sayaçları (sunucusuz ortamda bellek içi sayaç çalışmaz). Anahtar zaten özet; ham e-posta/IP saklanmaz.
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);
