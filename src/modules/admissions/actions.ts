"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { processOutbox } from "../notifications/service";
import { expireAndPromoteWaitlist, issueOffersForAccepted, respondToOffer } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function revalidateEvent(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (!slug) return;
  revalidatePath(`/panel/etkinlik/${slug}/kabul`);
  revalidatePath(`/panel/etkinlik/${slug}/basvurular`);
  revalidatePath(`/etkinlik/${slug}/basvuru`);
}

export async function issueOffersForAcceptedAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const res = await issueOffersForAccepted(actor, eventId);
    if (res.issued > 0) after(() => processOutbox());
    await revalidateEvent(eventId);
    return { ok: `${res.issued} davet oluşturuldu${res.skipped ? `, ${res.skipped} atlandı` : ""}.` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "admissions" });
    return { error: message };
  }
}

export async function expireAndPromoteAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const res = await expireAndPromoteWaitlist(actor, eventId);
    if (res.promoted > 0) after(() => processOutbox());
    await revalidateEvent(eventId);
    return { ok: `${res.expired} süresi dolan kapatıldı, ${res.promoted} yedek aday davet edildi.` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "admissions" });
    return { error: message };
  }
}

export async function respondToOfferAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const decision = str(f, "decision") === "confirm" ? "confirm" : "decline";
  try {
    await respondToOffer(actor, eventId, decision);
    await revalidateEvent(eventId);
    return { ok: decision === "confirm" ? "Katılımın onaylandı! Etkinlik paneline erişebilirsin." : "Daveti reddettin." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "admissions" });
    return { error: message };
  }
}
