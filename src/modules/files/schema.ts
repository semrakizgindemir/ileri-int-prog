import { sql } from "drizzle-orm";
import { check, customType, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const FILE_PURPOSES = ["transcript", "media", "public_image"] as const; // oyun paketleri ayrı depolanır
export const FILE_TYPES = ["pdf", "png", "jpeg"] as const;
const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/**
 * Yüklenen dosyanın META verisi. İçerik depoda (`storage_key` ile) tutulur; yol/ad asla kullanıcıdan gelmez.
 * Silme yumuşaktır (`deleted_at`) ki kota ve denetim izi tutarlı kalsın; içerik depodan gerçekten silinir.
 */
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerUserId: uuid("owner_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "restrict" }),
    purpose: text("purpose").notNull(),
    originalName: text("original_name").notNull(), // yalnızca görüntüleme metni; yol olarak ASLA kullanılmaz
    detectedType: text("detected_type").notNull(), // ilk baytlardan (magic bytes) tespit edilen tür
    mimeType: text("mime_type").notNull(), // tespit edilen türden türetilir, istemcinin beyanından değil
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    storageKey: uuid("storage_key").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("files_owner_idx").on(t.ownerUserId),
    check("files_purpose", sql`${t.purpose} in (${list(FILE_PURPOSES)})`),
    check("files_type", sql`${t.detectedType} in (${list(FILE_TYPES)})`),
    check("files_size", sql`${t.sizeBytes} > 0 and ${t.sizeBytes} <= 104857600`), // mutlak tavan 100 MB
    check("files_sha256", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check("files_name_len", sql`char_length(${t.originalName}) between 1 and 120`),
  ],
);

/**
 * Dosya İÇERİĞİ — yalnızca `STORAGE_DRIVER=db` iken dolar (Vercel gibi kalıcı diski olmayan ortam).
 * Oyun paketinin `files` satırı olmadığından yabancı anahtar yoktur; anahtar depo arayüzünün ürettiği UUID'dir.
 */
export const fileContents = pgTable("file_contents", {
  storageKey: uuid("storage_key").primaryKey(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
