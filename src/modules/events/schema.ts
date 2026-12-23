import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const eventStatus = pgEnum("event_status", ["draft", "published", "archived"]);

export const STAGE_KINDS = ["application", "training", "competition", "result"] as const;
export const SHOWCASE_KINDS = ["sponsor", "instructor", "organizer", "faq"] as const;
export const PALETTES = ["yagmur", "sis", "sonbahar", "poster", "night", "retro"] as const;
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
    location: text("location"),
    contact: text("contact"),
    applicationDeadline: timestamp("application_deadline", { withTimezone: true }),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    archivedThemeVersionId: bigint("archived_theme_version_id", { mode: "number" }),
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
    palette: text("palette").notNull().default("yagmur"),
    font: text("font").notNull().default("pixel"),
    homeLayout: text("home_layout").notNull().default("classic"),
    heroTitle: text("hero_title"),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    backgroundUrl: text("background_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("themes_palette", sql`${t.palette} in (${list(PALETTES)})`),
    check("themes_font", sql`${t.font} in (${list(FONTS)})`),
    check("themes_layout", sql`${t.homeLayout} in (${list(LAYOUTS)})`),
    // Yalnızca https görsel adresi: javascript:/data: gibi şemalar veritabanında da reddedilir.
    check("themes_logo_https", sql`${t.logoUrl} is null or ${t.logoUrl} ~ '^https://[^\\s]+$'`),
    check("themes_cover_https", sql`${t.coverUrl} is null or ${t.coverUrl} ~ '^https://[^\\s]+$'`),
    check("themes_background_https", sql`${t.backgroundUrl} is null or ${t.backgroundUrl} ~ '^https://[^\\s]+$'`),
  ],
);

/**
 * Tema geçmişi (PDF 02: "Geçmiş temalar korunur"). Her tema kaydı bir sürüm ekler; satırlar değişmez
 * (UPDATE/DELETE tetikleyiciyle engellenir, bkz. migrasyon). Geri yükleme = eski değerle yeni sürüm.
 */
export const eventThemeVersions = pgTable(
  "event_theme_versions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "restrict" }),
    palette: text("palette").notNull(),
    font: text("font").notNull(),
    homeLayout: text("home_layout").notNull(),
    heroTitle: text("hero_title"),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    backgroundUrl: text("background_url"),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("theme_versions_event_idx").on(t.eventId, t.id)],
);

/** Etkinlik aşamaları (başvuru, eğitim, yarışma, sonuç): takvim + görünürlük. Etkinlik başına her türden en fazla bir satır. */
export const eventStages = pgTable(
  "event_stages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    isVisible: boolean("is_visible").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("event_stages_event_kind").on(t.eventId, t.kind),
    check("event_stages_kind", sql`${t.kind} in (${list(STAGE_KINDS)})`),
    check("event_stages_dates_order", sql`${t.endsAt} is null or ${t.startsAt} is null or ${t.endsAt} >= ${t.startsAt}`),
  ],
);

/**
 * Herkese açık vitrin içeriği: sponsor, eğitmen, organizatör, SSS. Bu bir SUNUM verisidir; kullanıcı hesaplarına/rollerine
 * bağlı değildir (yetki `event_memberships`'ten gelir, vitrinde görünmek yetki vermez ve kişisel veri sızdırmaz).
 */
export const eventShowcaseItems = pgTable(
  "event_showcase_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(), // sponsor/eğitmen/organizatör adı veya SSS sorusu
    body: text("body"), // biyografi / açıklama / SSS yanıtı
    url: text("url"),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isVisible: boolean("is_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("showcase_event_kind_idx").on(t.eventId, t.kind, t.sortOrder),
    check("showcase_kind", sql`${t.kind} in (${list(SHOWCASE_KINDS)})`),
    check("showcase_title_len", sql`char_length(${t.title}) between 1 and 200`),
    check("showcase_body_len", sql`${t.body} is null or char_length(${t.body}) <= 3000`),
    check("showcase_faq_needs_answer", sql`${t.kind} <> 'faq' or (${t.body} is not null and char_length(${t.body}) > 0)`),
    check("showcase_url_https", sql`${t.url} is null or ${t.url} ~ '^https://[^\\s]+$'`),
    check("showcase_image_https", sql`${t.imageUrl} is null or ${t.imageUrl} ~ '^https://[^\\s]+$'`),
    check("showcase_sort_range", sql`${t.sortOrder} between 0 and 1000`),
  ],
);
