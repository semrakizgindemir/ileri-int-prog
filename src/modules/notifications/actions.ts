"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { createAnnouncement, markNotificationRead } from "./announcements";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function markReadAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await markNotificationRead(actor, str(f, "notificationId"));
    revalidatePath("/panel/bildirimler");
    revalidatePath("/panel");
    return { ok: "Okundu olarak işaretlendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}

export async function createAnnouncementAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const audienceRoles = f.getAll("audienceRoles").map(String).filter(Boolean);
  const publishAtRaw = str(f, "publishAt").trim();
  const sendEmail = f.get("sendEmail") === "1";
  try {
    await createAnnouncement(actor, eventId, {
      title: str(f, "title"),
      body: str(f, "body"),
      audienceRoles,
      ...(publishAtRaw ? { publishAt: new Date(publishAtRaw) } : {}),
      sendEmail,
    });
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) revalidatePath(`/panel/etkinlik/${slug}/duyurular`);
    revalidatePath("/panel/bildirimler");
    return { ok: publishAtRaw ? "Duyuru planlandı." : "Duyuru yayınlandı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}
