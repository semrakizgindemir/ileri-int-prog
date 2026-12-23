"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { createAnnouncement, dispatchDueAnnouncements, markNotificationRead } from "./announcements";
import { processOutboxByAdmin, retryEmailOutboxItem } from "./service";
import { resetTemplate, saveTemplate } from "./template-service";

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
    if (status === 500) logError("action failed", e, { module: "notifications" });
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
    if (status === 500) logError("action failed", e, { module: "notifications" });
    return { error: message };
  }
}

export async function dispatchAnnouncementsNowAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const { can } = await import("../identity/authorization");
    if (!can(actor, "announcement.manage", { eventId })) return { error: "Bu işlem için yetkin yok." };
    const res = await dispatchDueAnnouncements(eventId);
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) revalidatePath(`/panel/etkinlik/${slug}/duyurular`);
    return { ok: `${res.dispatched} zamanı gelmiş duyuru dağıtıldı (${res.delivered} bildirim).` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "notifications" });
    return { error: message };
  }
}

export async function runOutboxNowAction(): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    const res = await processOutboxByAdmin(actor);
    revalidatePath("/panel/yonetim/eposta");
    return { ok: `Kuyruk işlendi — Gönderilen: ${res.sent}, Yeniden denenecek: ${res.retried}, Hatalı: ${res.failed}.` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "notifications" });
    return { error: message };
  }
}

export async function retryOutboxAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await retryEmailOutboxItem(actor, str(f, "outboxId"));
    revalidatePath("/panel/yonetim/eposta");
    return { ok: "Kayıt yeniden gönderim kuyruğuna alındı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "notifications" });
    return { error: message };
  }
}

export async function saveTemplateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await saveTemplate(actor, str(f, "key"), { subject: str(f, "subject"), body: str(f, "body") });
    revalidatePath("/panel/yonetim/eposta");
    return { ok: "Şablon kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "notifications" });
    return { error: message };
  }
}

export async function resetTemplateAction(f: FormData): Promise<void> {
  const { actor } = await requireUser();
  await resetTemplate(actor, str(f, "key"));
  revalidatePath("/panel/yonetim/eposta");
}
