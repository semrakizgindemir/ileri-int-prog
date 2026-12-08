import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { events } from "../events/schema";
import { users } from "../identity/schema";

export const CONTRIBUTION_KINDS = ["cash", "in_kind"] as const;
export const CONTRIBUTION_STATUSES = ["promised", "received", "cancelled"] as const;
export const LINE_TYPES = ["income", "expense"] as const;
const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));

/** Sponsor katkıları (tutar tamsayı kuruş — ondalık kayma yok, PDF 17). */
export const sponsorContributions = pgTable(
  "sponsor_contributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    sponsorName: text("sponsor_name").notNull(),
    kind: text("kind").notNull(),
    amountKurus: integer("amount_kurus").notNull().default(0),
    description: text("description"),
    status: text("status").notNull().default("promised"),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("sponsor_contrib_event_idx").on(t.eventId),
    check("sponsor_contrib_kind", sql`${t.kind} in (${list(CONTRIBUTION_KINDS)})`),
    check("sponsor_contrib_status", sql`${t.status} in (${list(CONTRIBUTION_STATUSES)})`),
    check("sponsor_contrib_amount", sql`${t.amountKurus} >= 0`),
  ],
);

/** Planlanan bütçe kalemleri. */
export const budgetLines = pgTable(
  "budget_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    title: text("title").notNull(),
    type: text("type").notNull(),
    plannedKurus: integer("planned_kurus").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("budget_lines_event_idx").on(t.eventId),
    check("budget_lines_type", sql`${t.type} in (${list(LINE_TYPES)})`),
    check("budget_lines_planned", sql`${t.plannedKurus} >= 0`),
  ],
);

/** Gerçekleşen giderler (silinmez; hatalı kayıt gerekçeyle `is_void=true` işaretlenir). */
export const budgetExpenses = pgTable(
  "budget_expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    lineId: uuid("line_id").references(() => budgetLines.id, { onDelete: "set null" }),
    amountKurus: integer("amount_kurus").notNull(),
    description: text("description").notNull(),
    spentAt: timestamp("spent_at", { withTimezone: true }).notNull().defaultNow(),
    isVoid: boolean("is_void").notNull().default(false),
    voidReason: text("void_reason"),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("budget_expenses_event_idx").on(t.eventId),
    check("budget_expenses_pos", sql`${t.amountKurus} > 0`),
    check("budget_expenses_void_reason", sql`not ${t.isVoid} or (${t.voidReason} is not null and char_length(${t.voidReason}) >= 5)`),
  ],
);

/** Envanter kayıtları. */
export const inventoryItems = pgTable(
  "inventory_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitCostKurus: integer("unit_cost_kurus").notNull().default(0),
    owner: text("owner").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("inventory_event_idx").on(t.eventId),
    check("inventory_qty_cost", sql`${t.quantity} >= 0 and ${t.unitCostKurus} >= 0`),
  ],
);
