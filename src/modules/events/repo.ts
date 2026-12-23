import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventSettings, eventShowcaseItems, eventStages, events, eventThemes, eventThemeVersions } from "./schema";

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

// ---- tema geçmişi (yalnızca ekleme)
export type ThemeSnapshot = Omit<ThemeRow, "eventId" | "updatedAt">;
export const insertThemeVersion = (v: ThemeSnapshot & { eventId: string; createdBy: string }, x: Executor = db()) => x.insert(eventThemeVersions).values(v);
export const listThemeVersions = (eventId: string, limit = 20) =>
  db().select().from(eventThemeVersions).where(eq(eventThemeVersions.eventId, eventId)).orderBy(desc(eventThemeVersions.id)).limit(limit);
export const getThemeVersion = async (id: number) => (await db().select().from(eventThemeVersions).where(eq(eventThemeVersions.id, id)).limit(1))[0];

// ---- aşamalar
export const listStages = (eventId: string) => db().select().from(eventStages).where(eq(eventStages.eventId, eventId));
export const upsertStage = (v: { eventId: string; kind: string; startsAt: Date | null; endsAt: Date | null; isVisible: boolean }, x: Executor = db()) =>
  x.insert(eventStages).values(v).onConflictDoUpdate({ target: [eventStages.eventId, eventStages.kind], set: { startsAt: v.startsAt, endsAt: v.endsAt, isVisible: v.isVisible, updatedAt: sql`now()` } });

// ---- vitrin
export type ShowcaseRow = typeof eventShowcaseItems.$inferSelect;
export type ShowcaseValues = { title: string; body: string | null; url: string | null; imageUrl: string | null; sortOrder: number; isVisible: boolean };
export const listShowcase = (eventId: string, onlyVisible = false) =>
  db().select().from(eventShowcaseItems)
    .where(onlyVisible ? and(eq(eventShowcaseItems.eventId, eventId), eq(eventShowcaseItems.isVisible, true)) : eq(eventShowcaseItems.eventId, eventId))
    .orderBy(asc(eventShowcaseItems.sortOrder), asc(eventShowcaseItems.createdAt), asc(eventShowcaseItems.id));
export const getShowcaseItem = async (id: string) => (await db().select().from(eventShowcaseItems).where(eq(eventShowcaseItems.id, id)).limit(1))[0];
export const countShowcase = async (eventId: string, kind: string, x: Executor = db()) =>
  (await x.select({ n: sql<number>`count(*)::int` }).from(eventShowcaseItems).where(and(eq(eventShowcaseItems.eventId, eventId), eq(eventShowcaseItems.kind, kind))))[0]!.n;
export const insertShowcase = async (v: ShowcaseValues & { eventId: string; kind: string }, x: Executor = db()) => (await x.insert(eventShowcaseItems).values(v).returning())[0]!;
export const updateShowcase = async (id: string, v: ShowcaseValues, x: Executor = db()) =>
  (await x.update(eventShowcaseItems).set({ ...v, updatedAt: sql`now()` }).where(eq(eventShowcaseItems.id, id)).returning())[0];
export const deleteShowcase = (id: string, x: Executor = db()) => x.delete(eventShowcaseItems).where(eq(eventShowcaseItems.id, id));

/** Önceki etkinliğin ayarları, teması ve vitrin içeriği yeni etkinliğe kopyalanır (PDF 02). Tarihler kopyalanmaz. */
export async function copyConfiguration(fromId: string, toId: string, userId: string, x: Executor) {
  const settings = await x.select().from(eventSettings).where(eq(eventSettings.eventId, fromId));
  if (settings.length) await x.insert(eventSettings).values(settings.map((s) => ({ eventId: toId, key: s.key, value: s.value, updatedBy: userId })));
  const [theme] = await x.select().from(eventThemes).where(eq(eventThemes.eventId, fromId));
  if (theme) {
    const values = { ...theme, eventId: toId, updatedAt: undefined }; // undefined: veritabanı varsayılanı
    await x.insert(eventThemes).values(values);
    await x.insert(eventThemeVersions).values({ ...values, createdBy: userId });
  }
  const items = await x.select().from(eventShowcaseItems).where(eq(eventShowcaseItems.eventId, fromId));
  if (items.length) await x.insert(eventShowcaseItems).values(items.map((v) => ({ ...v, id: undefined, createdAt: undefined, updatedAt: undefined, eventId: toId })));
}
