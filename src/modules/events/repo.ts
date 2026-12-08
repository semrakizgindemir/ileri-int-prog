import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { events } from "./schema";

export const findBySlug = async (slug: string) => (await db().select().from(events).where(eq(events.slug, slug)).limit(1))[0];
export const findByIds = (ids: string[]) => (ids.length ? db().select().from(events).where(inArray(events.id, ids)) : Promise.resolve([]));
