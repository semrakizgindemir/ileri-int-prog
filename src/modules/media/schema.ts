import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { IMAGE_URL_PATTERN } from "../../lib/image-url";
import { events } from "../events/schema";
import { users } from "../identity/schema";
import { teams } from "../teams/schema";

export const ALBUM_VISIBILITY = ["members", "public"] as const;
export const MEDIA_STATUSES = ["visible", "hidden", "removed"] as const;
export const REPORT_REASONS = ["inappropriate", "copyright", "privacy", "other"] as const;
export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

export const mediaAlbums = pgTable(
  "media_albums",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    visibility: text("visibility").notNull().default("members"),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("media_albums_event_idx").on(t.eventId),
    check("media_albums_vis", sql`${t.visibility} in (${list(ALBUM_VISIBILITY)})`),
  ],
);

export const mediaItems = pgTable(
  "media_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    albumId: uuid("album_id").notNull().references(() => mediaAlbums.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    kind: text("kind").notNull().default("photo"), // video: imageUrl dış video bağlantısıdır
    imageUrl: text("image_url").notNull(),
    caption: text("caption"),
    status: text("status").notNull().default("visible"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("media_items_album_idx").on(t.albumId, t.status),
    check("media_items_status", sql`${t.status} in (${list(MEDIA_STATUSES)})`),
    check("media_items_kind", sql`${t.kind} = 'photo' or (${t.kind} = 'video' and ${t.imageUrl} like 'https://%')`),
    check("media_items_url", sql`${t.imageUrl} ~ ${sql.raw(`'${IMAGE_URL_PATTERN}'`)}`),
  ],
);

export const mediaLikes = pgTable(
  "media_likes",
  {
    mediaId: uuid("media_id").notNull().references(() => mediaItems.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.mediaId, t.userId] })],
);

export const mediaComments = pgTable(
  "media_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    mediaId: uuid("media_id").notNull().references(() => mediaItems.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    body: text("body").notNull(),
    status: text("status").notNull().default("visible"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("media_comments_media_idx").on(t.mediaId),
    check("media_comments_body_len", sql`char_length(${t.body}) between 1 and 500`),
    check("media_comments_status", sql`${t.status} in (${list(MEDIA_STATUSES)})`),
  ],
);

export const mediaReports = pgTable(
  "media_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id").notNull().references(() => mediaItems.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    reason: text("reason").notNull(),
    note: text("note"),
    status: text("status").notNull().default("open"),
    resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("media_reports_unique").on(t.mediaId, t.reporterId),
    check("media_reports_reason", sql`${t.reason} in (${list(REPORT_REASONS)})`),
    check("media_reports_status", sql`${t.status} in (${list(REPORT_STATUSES)})`),
  ],
);

/** Fotoğraftaki kişi veya takım etiketi (PDF 16). Tam olarak biri dolu. */
export const mediaTags = pgTable(
  "media_tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    mediaId: uuid("media_id").notNull().references(() => mediaItems.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  },
  (t) => [
    check("media_tags_target", sql`num_nonnulls(${t.userId}, ${t.teamId}) = 1`),
    unique("media_tags_user").on(t.mediaId, t.userId),
    unique("media_tags_team").on(t.mediaId, t.teamId),
  ],
);
