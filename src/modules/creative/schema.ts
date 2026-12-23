import { sql } from "drizzle-orm";
import { check, index, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";

/**
 * Katılımcı yaratıcı girdileri (PDF 09): 2 kavram + 2 renk + 1 cümle (sayılar etkinlik ayarından).
 * Takım kurulana kadar diğer katılımcılardan gizlidir; yalnızca sahibi kendi kaydını okur/düzenler.
 */
export const creativeInputs = pgTable(
  "creative_inputs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    concepts: jsonb("concepts").$type<string[]>().notNull(),
    colors: jsonb("colors").$type<string[]>().notNull(),
    sentence: text("sentence").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("creative_inputs_event_user").on(t.eventId, t.userId),
    index("creative_inputs_event_idx").on(t.eventId),
    check("creative_inputs_sentence_len", sql`${t.sentence} = '' or char_length(${t.sentence}) between 3 and 500`),
  ],
);
