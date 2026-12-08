"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { archiveEvent } from "./service";

export type FormState = { error?: string; ok?: string };

export async function archiveEventAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = String(f.get("eventId") ?? "");
  try {
    await archiveEvent(actor, eventId);
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) {
      revalidatePath(`/panel/etkinlik/${slug}`);
      revalidatePath(`/panel/etkinlik/${slug}/ayarlar`);
      revalidatePath(`/arsiv/${slug}`);
    }
    revalidatePath("/arsiv");
    revalidatePath("/");
    return { ok: "Etkinlik kalıcı arşive alındı ve mevcut tema sürümü sabitlendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "archive" });
    return { error: message };
  }
}
