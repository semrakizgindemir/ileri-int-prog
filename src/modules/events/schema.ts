import { sql } from "drizzle-orm";
import { check, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const eventStatus = pgEnum("event_status", ["draft", "published", "archived"]);

export const PALETTES = ["poster", "night", "retro"] as const;
export const FONTS = ["pixel", "block", "mono"] as const;
export const LAYOUTS = ["classic", "compact"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    year: integer("year").notNull(),
    status: eventStatus("status").notNull().default("draft"),
    kind: text("kind"),
    tagline: text("tagline"),
    description: text("description"),
    rules: text("rules"),
    applicationDeadline: timestamp("application_deadline", { withTimezone: true }),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("events_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("events_year_range", sql`${t.year} between 2000 and 2100`),
    check("events_dates_order", sql`${t.endsAt} is null or ${t.startsAt} is null or ${t.endsAt} >= ${t.startsAt}`),
    // Yayındaki/arşivdeki etkinliğin tarihleri zorunlu: kural veritabanında da durur (uygulamayı atlayan yazma da reddedilir).
    check("events_published_needs_dates", sql`${t.status} = 'draft' or (${t.startsAt} is not null and ${t.applicationDeadline} is not null)`),
  ],
);

/** Etkinlik başına anahtar/değer ayarı. Geçerli anahtarlar ve değer şemaları `settings-catalog.ts`'tedir. */
export const eventSettings = pgTable(
  "event_settings",
  {
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    updatedBy: uuid("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.key] })],
);

/** Etkinliğin kendi teması: yeni tema başka etkinliği etkilemez (kabul 20). Satır yoksa varsayılan tema. */
export const eventThemes = pgTable(
  "event_themes",
  {
    eventId: uuid("event_id").primaryKey().references(() => events.id, { onDelete: "cascade" }),
    palette: text("palette").notNull().default("poster"),
    font: text("font").notNull().default("pixel"),
    homeLayout: text("home_layout").notNull().default("classic"),
    heroTitle: text("hero_title"),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("themes_palette", sql`${t.palette} in (${list(PALETTES)})`),
    check("themes_font", sql`${t.font} in (${list(FONTS)})`),
    check("themes_layout", sql`${t.homeLayout} in (${list(LAYOUTS)})`),
    // Yalnızca https görsel adresi: javascript:/data: gibi şemalar veritabanında da reddedilir.
    check("themes_logo_https", sql`${t.logoUrl} is null or ${t.logoUrl} ~ '^https://[^\\s]+$'`),
    check("themes_cover_https", sql`${t.coverUrl} is null or ${t.coverUrl} ~ '^https://[^\\s]+$'`),
  ],
);
