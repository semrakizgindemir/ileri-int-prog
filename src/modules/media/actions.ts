"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import type { ALBUM_VISIBILITY, MEDIA_STATUSES, REPORT_REASONS } from "./schema";
import { addMediaItem, commentMediaItem, createAlbum, likeMediaItem, moderateMediaItem, reportMediaItem, tagMediaItem, untagMediaItem } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/medya`);
}

export async function createAlbumAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await createAlbum(actor, eventId, {
      title: str(f, "title"),
      visibility: (str(f, "visibility") || "members") as (typeof ALBUM_VISIBILITY)[number],
    });
    await rev(eventId);
    return { ok: "Albüm oluşturuldu." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function addMediaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addMediaItem(actor, eventId, {
      albumId: str(f, "albumId"),
      imageUrl: str(f, "imageUrl"),
      videoUrl: str(f, "videoUrl"),
      caption: str(f, "caption"),
    });
    await rev(eventId);
    return { ok: "Paylaşıldı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function likeMediaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await likeMediaItem(actor, eventId, str(f, "mediaId"));
    await rev(eventId);
    return { ok: "Beğenildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function commentMediaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await commentMediaItem(actor, eventId, str(f, "mediaId"), str(f, "body"));
    await rev(eventId);
    return { ok: "Yorum eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function reportMediaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await reportMediaItem(actor, eventId, str(f, "mediaId"), str(f, "reason") as (typeof REPORT_REASONS)[number], str(f, "note"));
    await rev(eventId);
    return { ok: "Bildirim moderasyon kuyruğuna iletildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function moderateMediaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await moderateMediaItem(actor, eventId, str(f, "mediaId"), str(f, "status") as (typeof MEDIA_STATUSES)[number]);
    await rev(eventId);
    return { ok: "Moderasyon durumu güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function tagMediaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const [kind, id] = str(f, "target").split(":");
  try {
    await tagMediaItem(actor, eventId, str(f, "mediaId"), kind === "team" ? { teamId: id } : { userId: id });
    await rev(eventId);
    return { ok: "Etiket eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "media" });
    return { error: message };
  }
}

export async function untagMediaAction(f: FormData): Promise<void> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  await untagMediaItem(actor, eventId, str(f, "tagId"));
  await rev(eventId);
}
