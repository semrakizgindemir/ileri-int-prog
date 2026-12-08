import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventSettings, events, eventThemes } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;
export type EventRow = typeof events.$inferSelect;
export type ThemeRow = typeof eventThemes.$inferSelect;

export const findBySlug = async (slug: string) => (await db().select().from(events).where(eq(events.slug, slug)).limit(1))[0];
export const findById = async (id: string) => (await db().select().from(events).where(eq(events.id, id)).limit(1))[0];
export const findByIds = (ids: string[]) => (ids.length ? db().select().from(events).where(inArray(events.id, ids)) : Promise.resolve([]));
export const listAll = () => db().select().from(events).orderBy(desc(events.year), events.name);
export const listPublic = () =>
  db().select().from(events).where(inArray(events.status, ["published", "archived"])).orderBy(desc(events.startsAt));

export const insert = async (v: { slug: string; name: string; year: number }, x: Executor = db()) => (await x.insert(events).values(v).returning())[0]!;
export const update = async (id: string, v: Partial<Omit<EventRow, "id" | "createdAt">>, x: Executor = db()) =>
  (await x.update(events).set({ ...v, updatedAt: sql`now()` }).where(eq(events.id, id)).returning())[0];

export const listSettings = (eventId: string) => db().select().from(eventSettings).where(eq(eventSettings.eventId, eventId));
export const getSetting = async (eventId: string, key: string) =>
  (await db().select().from(eventSettings).where(and(eq(eventSettings.eventId, eventId), eq(eventSettings.key, key))).limit(1))[0];
export const upsertSetting = (v: { eventId: string; key: string; value: unknown; updatedBy: string }, x: Executor = db()) =>
  x.insert(eventSettings).values(v).onConflictDoUpdate({ target: [eventSettings.eventId, eventSettings.key], set: { value: v.value, updatedBy: v.updatedBy, updatedAt: sql`now()` } });

export const getTheme = async (eventId: string) => (await db().select().from(eventThemes).where(eq(eventThemes.eventId, eventId)).limit(1))[0];
export const upsertTheme = (eventId: string, v: Omit<ThemeRow, "eventId" | "updatedAt">, x: Executor = db()) =>
  x.insert(eventThemes).values({ eventId, ...v }).onConflictDoUpdate({ target: eventThemes.eventId, set: { ...v, updatedAt: sql`now()` } });
