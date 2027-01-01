import "server-only";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { isImageUrl } from "@/lib/image-url";
import { forbidden, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived } from "../events/service";
import { storeUpload } from "../files/service";
import { can, type Actor } from "../identity/authorization";
import { eventMemberships, users } from "../identity/schema";
import { teams } from "../teams/schema";
import { ALBUM_VISIBILITY, MEDIA_STATUSES, mediaAlbums, mediaComments, mediaItems, mediaLikes, mediaReports, mediaTags, REPORT_REASONS } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const imageUrl = z.string().trim().refine(isImageUrl, "Bir görsel yükleyin.");

export async function createAlbum(actor: Actor, eventId: string, input: { title: string; visibility?: (typeof ALBUM_VISIBILITY)[number] }) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const vis = input.visibility ?? "members";
  if (vis === "public" && !can(actor, "media.moderate", { eventId })) throw forbidden("Herkese açık albümü yalnızca organizatör oluşturabilir.");
  if (input.title.trim().length < 2) throw validationError("Albüm adı en az 2 karakter olmalı.");
  const [row] = await db().insert(mediaAlbums).values({ eventId, title: input.title.trim(), visibility: vis, createdBy: actor.userId }).returning();
  return row!;
}

export async function addMediaItem(actor: Actor, eventId: string, input: { albumId: string; imageUrl: string; videoUrl?: string; caption?: string }) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(input.albumId)) throw notFound();
  const [album] = await db().select().from(mediaAlbums).where(and(eq(mediaAlbums.id, input.albumId), eq(mediaAlbums.eventId, eventId))).limit(1);
  if (!album) throw notFound();
  const video = input.videoUrl?.trim();
  if (video && !/^https:\/\/\S+$/.test(video)) throw validationError("Video bağlantısı https:// ile başlamalı.");
  const p = video ? { success: true as const, data: video } : imageUrl.safeParse(input.imageUrl);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const [row] = await db()
    .insert(mediaItems)
    .values({ albumId: album.id, eventId, authorId: actor.userId, kind: video ? "video" : "photo", imageUrl: p.data, caption: input.caption?.trim().slice(0, 300) || null })
    .returning();
  return row!;
}

export async function likeMediaItem(actor: Actor, eventId: string, mediaId: string) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(mediaId)) throw notFound();
  const [item] = await db().select().from(mediaItems).where(and(eq(mediaItems.id, mediaId), eq(mediaItems.eventId, eventId), eq(mediaItems.status, "visible"))).limit(1);
  if (!item) throw notFound();
  await db().insert(mediaLikes).values({ mediaId: item.id, userId: actor.userId }).onConflictDoNothing();
  const rows = await db().select({ n: sql<string>`count(*)` }).from(mediaLikes).where(eq(mediaLikes.mediaId, item.id));
  return { likes: Number(rows[0]?.n ?? 0) };
}

export async function commentMediaItem(actor: Actor, eventId: string, mediaId: string, body: string) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(mediaId)) throw notFound();
  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > 500) throw validationError("Yorum 1–500 karakter olmalı.");
  const [item] = await db().select().from(mediaItems).where(and(eq(mediaItems.id, mediaId), eq(mediaItems.eventId, eventId), eq(mediaItems.status, "visible"))).limit(1);
  if (!item) throw notFound();
  const [row] = await db().insert(mediaComments).values({ mediaId: item.id, authorId: actor.userId, body: trimmed }).returning();
  return row!;
}

export async function reportMediaItem(actor: Actor, eventId: string, mediaId: string, reason: (typeof REPORT_REASONS)[number], note?: string) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  if (!isUuid(mediaId)) throw notFound();
  const [item] = await db().select().from(mediaItems).where(and(eq(mediaItems.id, mediaId), eq(mediaItems.eventId, eventId))).limit(1);
  if (!item) throw notFound();
  await db().insert(mediaReports).values({ eventId, mediaId: item.id, reporterId: actor.userId, reason, note: note?.trim().slice(0, 300) || null }).onConflictDoNothing();
}

export async function moderateMediaItem(actor: Actor, eventId: string, mediaId: string, status: (typeof MEDIA_STATUSES)[number]) {
  if (!can(actor, "media.moderate", { eventId })) throw notFound();
  if (!isUuid(mediaId)) throw notFound();
  return db().transaction(async (tx) => {
    const [row] = await tx.update(mediaItems).set({ status }).where(and(eq(mediaItems.id, mediaId), eq(mediaItems.eventId, eventId))).returning();
    if (!row) throw notFound();
    await recordAudit({ actorUserId: actor.userId, action: "media.moderate", resourceType: "media_item", resourceId: row.id, eventId, metadata: { status } }, tx);
    return row;
  });
}

/** Herkese açık canlı duvar: yalnızca `public` albümlerdeki `visible` öğeler döner. */
export async function listPublicLiveWall(eventId: string, limit = 50) {
  return db()
    .select({ id: mediaItems.id, kind: mediaItems.kind, imageUrl: mediaItems.imageUrl, caption: mediaItems.caption, createdAt: mediaItems.createdAt, albumTitle: mediaAlbums.title })
    .from(mediaItems)
    .innerJoin(mediaAlbums, eq(mediaItems.albumId, mediaAlbums.id))
    .where(and(eq(mediaItems.eventId, eventId), eq(mediaAlbums.visibility, "public"), eq(mediaItems.status, "visible")))
    .orderBy(desc(mediaItems.createdAt))
    .limit(limit);
}

/** Kişi veya takım etiketle: hedef bu etkinliğin üyesi/takımı olmalı. Paylaşan veya moderatör kaldırabilir. */
export async function tagMediaItem(actor: Actor, eventId: string, mediaId: string, target: { userId?: string; teamId?: string }) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(mediaId)) throw notFound();
  const [item] = await db().select().from(mediaItems).where(and(eq(mediaItems.id, mediaId), eq(mediaItems.eventId, eventId), eq(mediaItems.status, "visible"))).limit(1);
  if (!item) throw notFound();
  const options = await listTagOptions(actor, eventId);
  const userId = options.people.find((x) => x.id === target.userId)?.id;
  const teamId = options.teams.find((x) => x.id === target.teamId)?.id;
  if (!userId === !teamId) throw validationError("Etiketlenecek bir kişi veya takım seçin.");
  await db().insert(mediaTags).values({ mediaId: item.id, userId, teamId, createdBy: actor.userId }).onConflictDoNothing();
}

/** Etiketi ekleyen, etiketlenen kişi veya moderatör kaldırabilir. */
export async function untagMediaItem(actor: Actor, eventId: string, tagId: string) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  if (!isUuid(tagId)) throw notFound();
  const [row] = await db().select({ tag: mediaTags }).from(mediaTags).innerJoin(mediaItems, eq(mediaTags.mediaId, mediaItems.id))
    .where(and(eq(mediaTags.id, tagId), eq(mediaItems.eventId, eventId))).limit(1);
  if (!row || (row.tag.createdBy !== actor.userId && row.tag.userId !== actor.userId && !can(actor, "media.moderate", { eventId }))) throw notFound();
  await db().delete(mediaTags).where(eq(mediaTags.id, tagId));
}

/** Etiket seçenekleri: yalnızca ad (e-posta yok). */
export async function listTagOptions(actor: Actor, eventId: string) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  const [people, teamRows] = await Promise.all([
    db().selectDistinct({ id: users.id, name: users.fullName }).from(eventMemberships).innerJoin(users, eq(eventMemberships.userId, users.id))
      .where(and(eq(eventMemberships.eventId, eventId), ne(eventMemberships.role, "applicant"))).orderBy(users.fullName),
    db().select({ id: teams.id, name: teams.name }).from(teams).where(eq(teams.eventId, eventId)).orderBy(teams.name),
  ]);
  return { people, teams: teamRows };
}

/** Etkinlik içi medya galerisi (organizatör gizli/bildirilmiş öğeleri de görür; diğerleri yalnızca `visible`). */
export async function listEventMediaGallery(actor: Actor, eventId: string, filter: { album?: string; tag?: string; day?: string } = {}) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  const isMod = can(actor, "media.moderate", { eventId });
  const [albums, rawItems] = await Promise.all([
    db().select().from(mediaAlbums).where(eq(mediaAlbums.eventId, eventId)).orderBy(desc(mediaAlbums.createdAt)),
    db()
      .select({ item: mediaItems, authorName: users.fullName, albumTitle: mediaAlbums.title, albumVisibility: mediaAlbums.visibility })
      .from(mediaItems)
      .innerJoin(users, eq(mediaItems.authorId, users.id))
      .innerJoin(mediaAlbums, eq(mediaItems.albumId, mediaAlbums.id))
      .where(and(
        eq(mediaItems.eventId, eventId),
        isMod ? undefined : eq(mediaItems.status, "visible"),
        filter.album && isUuid(filter.album) ? eq(mediaItems.albumId, filter.album) : undefined,
        filter.tag && isUuid(filter.tag) ? sql`exists (select 1 from media_tags t where t.media_id = ${mediaItems.id} and (t.user_id = ${filter.tag} or t.team_id = ${filter.tag}))` : undefined,
        filter.day && /^\d{4}-\d{2}-\d{2}$/.test(filter.day) ? sql`(${mediaItems.createdAt} at time zone 'Europe/Istanbul')::date = ${filter.day}::date` : undefined,
      ))
      .orderBy(desc(mediaItems.createdAt))
      .limit(100),
  ]);
  const itemIds = rawItems.map((x) => x.item.id);
  if (itemIds.length === 0) return { albums, items: [] };

  const [likes, comments, reports, tags] = await Promise.all([
    db().select().from(mediaLikes).where(inArray(mediaLikes.mediaId, itemIds)),
    db()
      .select({ comment: mediaComments, authorName: users.fullName })
      .from(mediaComments)
      .innerJoin(users, eq(mediaComments.authorId, users.id))
      .where(inArray(mediaComments.mediaId, itemIds)),
    isMod
      ? db()
          .select({ report: mediaReports, reporterName: users.fullName })
          .from(mediaReports)
          .innerJoin(users, eq(mediaReports.reporterId, users.id))
          .where(inArray(mediaReports.mediaId, itemIds))
      : Promise.resolve([]),
    db()
      .select({ id: mediaTags.id, mediaId: mediaTags.mediaId, userId: mediaTags.userId, teamId: mediaTags.teamId, createdBy: mediaTags.createdBy, userName: users.fullName, teamName: teams.name })
      .from(mediaTags)
      .leftJoin(users, eq(mediaTags.userId, users.id))
      .leftJoin(teams, eq(mediaTags.teamId, teams.id))
      .where(inArray(mediaTags.mediaId, itemIds)),
  ]);

  return {
    albums,
    items: rawItems.map((x) => {
      const itemLikes = likes.filter((l) => l.mediaId === x.item.id);
      const itemReports = reports
        .filter((r) => r.report.mediaId === x.item.id)
        .map((r) => ({
          id: r.report.id,
          reason: r.report.reason,
          note: r.report.note,
          reporterName: r.reporterName,
          createdAt: r.report.createdAt,
        }));
      return {
        ...x.item,
        authorName: x.authorName,
        albumTitle: x.albumTitle,
        albumVisibility: x.albumVisibility,
        likeCount: itemLikes.length,
        likedByMe: itemLikes.some((l) => l.userId === actor.userId),
        comments: comments.filter((c) => c.comment.mediaId === x.item.id).map((c) => ({ ...c.comment, authorName: c.authorName })),
        reportCount: itemReports.length,
        tags: tags.filter((t) => t.mediaId === x.item.id).map((t) => ({ id: t.id, targetId: t.userId ?? t.teamId, name: t.userName ?? t.teamName ?? "?", canRemove: isMod || t.createdBy === actor.userId || t.userId === actor.userId })),
        reports: itemReports,
      };
    }),
  };
}

export async function uploadMediaImage(actor: Actor, eventId: string, data: Buffer, name: string, maxBytes: number) {
  if (!can(actor, "media.access", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const file = await storeUpload(actor, { purpose: "media", eventId, data, name, allowed: ["png", "jpeg"], maxBytes });
  return { url: `/api/images/${file.id}` };
}

/**
 * Yüklenen medya görselini kim görebilir: herkese açık albümdeki görünür öğe → herkes; aksi halde etkinlik üyesi
 * (gizlenen/kaldırılan öğe yalnızca moderatör). Henüz öğeye bağlanmamış yükleme yalnızca sahibine görünür.
 */
export async function canSeeMediaFile(actor: Actor | null, file: { id: string; ownerUserId: string; eventId: string | null }) {
  const rows = await db()
    .select({ status: mediaItems.status, visibility: mediaAlbums.visibility, eventId: mediaItems.eventId })
    .from(mediaItems)
    .innerJoin(mediaAlbums, eq(mediaItems.albumId, mediaAlbums.id))
    .where(eq(mediaItems.imageUrl, `/api/images/${file.id}`));
  if (rows.length === 0) return actor?.userId === file.ownerUserId;
  return rows.some((r) => {
    if (r.visibility === "public" && r.status === "visible") return true;
    if (!actor) return false;
    return r.status === "visible" ? can(actor, "media.access", { eventId: r.eventId }) : can(actor, "media.moderate", { eventId: r.eventId });
  });
}
