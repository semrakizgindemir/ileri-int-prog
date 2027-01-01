import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { events, eventThemeVersions } from "../events/schema";
import { getPublicShowcase, getPublicStages } from "../events/content-service";
import { DEFAULT_THEME, getTheme } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { eventMemberships } from "../identity/schema";
import { listAwardsWithResults } from "../judging/repo";
import { listPublicLiveWall } from "../media/service";
import { games } from "../submissions/schema";
import { teams } from "../teams/schema";

/**
 * Etkinliği kalıcı arşive alır ve o andaki tema sürümünü sabitler (PDF 18, kabul 20).
 * Arşivlenen etkinliğin teması sonradan değiştirilemez; yeni etkinliklerin teması eski arşivi etkilemez.
 */
export async function archiveEvent(actor: Actor, eventId: string, clock: Clock = systemClock) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  return db().transaction(async (tx) => {
    const [ev] = await tx.select().from(events).where(eq(events.id, eventId)).limit(1);
    if (!ev) throw notFound();
    if (ev.status === "archived") throw conflict("Bu etkinlik zaten arşivlenmiş.");
    if (ev.status === "draft") throw conflict("Taslak etkinlik arşivlenemez; önce yayınlayın.");

    // En son tema sürümünü bul; yoksa mevcut temadan bir sürüm kaydet
    let [latestVer] = await tx
      .select()
      .from(eventThemeVersions)
      .where(eq(eventThemeVersions.eventId, eventId))
      .orderBy(desc(eventThemeVersions.id))
      .limit(1);

    if (!latestVer) {
      const t = await getTheme(eventId);
      [latestVer] = await tx
        .insert(eventThemeVersions)
        .values({ eventId, createdBy: actor.userId, ...t })
        .returning();
    }

    const [updated] = await tx
      .update(events)
      .set({ status: "archived", archivedAt: clock.now(), archivedThemeVersionId: latestVer!.id, updatedAt: clock.now() })
      .where(eq(events.id, eventId))
      .returning();

    await recordAudit({ actorUserId: actor.userId, action: "event.archive", resourceType: "event", resourceId: eventId, eventId, metadata: { themeVersionId: latestVer!.id } }, tx);
    return updated!;
  });
}

/** Herkese açık arşiv listesi (yalnızca `archived`; taslaklar asla görünmez). */
export async function listArchivedEvents(filters: { year?: number; q?: string } = {}) {
  const rows = await db()
    .select({
      id: events.id,
      slug: events.slug,
      name: events.name,
      year: events.year,
      kind: events.kind,
      tagline: events.tagline,
      archivedAt: events.archivedAt,
    })
    .from(events)
    .where(eq(events.status, "archived"))
    .orderBy(desc(events.year), desc(events.archivedAt));

  return rows.filter((e) => {
    if (filters.year && e.year !== filters.year) return false;
    if (filters.q?.trim()) {
      const q = filters.q.trim().toLocaleLowerCase("tr-TR");
      return e.name.toLocaleLowerCase("tr-TR").includes(q) || (e.tagline ?? "").toLocaleLowerCase("tr-TR").includes(q);
    }
    return true;
  });
}

/**
 * Kalıcı arşiv sayfası verisi (PDF 18, kabul 20).
 * - Sabitlenmiş tema sürümünü kullanır.
 * - Açık sütun listeleriyle çalışır: öğrenci no, e-posta, telefon, transkript, bütçe, bireysel jüri/oy verisi ASLA dönmez.
 */
export async function getArchivedEventDetail(slug: string) {
  const [ev] = await db()
    .select({
      id: events.id,
      slug: events.slug,
      name: events.name,
      year: events.year,
      kind: events.kind,
      tagline: events.tagline,
      description: events.description,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      archivedAt: events.archivedAt,
      archivedThemeVersionId: events.archivedThemeVersionId,
    })
    .from(events)
    .where(and(eq(events.slug, slug), eq(events.status, "archived")))
    .limit(1);
  if (!ev) return null;

  const pinnedTheme = ev.archivedThemeVersionId
    ? (await db().select().from(eventThemeVersions).where(eq(eventThemeVersions.id, ev.archivedThemeVersionId)).limit(1))[0]
    : undefined;
  const theme = pinnedTheme
    ? {
        palette: pinnedTheme.palette,
        font: pinnedTheme.font,
        homeLayout: pinnedTheme.homeLayout,
        heroTitle: pinnedTheme.heroTitle,
        logoUrl: pinnedTheme.logoUrl,
        coverUrl: pinnedTheme.coverUrl,
        backgroundUrl: pinnedTheme.backgroundUrl,
      }
    : { ...DEFAULT_THEME };

  const [stages, showcase, publishedGames, awardsList, publicMedia, partCountRow, teamCountRow] = await Promise.all([
    getPublicStages(ev.id),
    getPublicShowcase(ev.id),
    db()
      .select({ id: games.id, slug: games.slug, title: games.title, genre: games.genre, engine: games.engine, coverUrl: games.coverUrl, teamName: teams.name })
      .from(games)
      .innerJoin(teams, eq(games.teamId, teams.id))
      .where(and(eq(games.eventId, ev.id), eq(games.status, "published"))),
    listAwardsWithResults(ev.id),
    listPublicLiveWall(ev.id, 24),
    db().select({ n: sql<string>`count(*)` }).from(eventMemberships).where(and(eq(eventMemberships.eventId, ev.id), eq(eventMemberships.role, "participant"))),
    db().select({ n: sql<string>`count(*)` }).from(teams).where(eq(teams.eventId, ev.id)),
  ]);

  return {
    event: ev,
    theme,
    content: { stages, showcase },
    games: publishedGames,
    awards: awardsList,
    media: publicMedia,
    stats: {
      participants: Number(partCountRow[0]?.n ?? 0),
      teams: Number(teamCountRow[0]?.n ?? 0),
      games: publishedGames.length,
    },
  };
}
