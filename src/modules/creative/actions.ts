"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { saveMyCreativeInput } from "./service";

export type FormState = { error?: string; ok?: string };

export async function saveCreativeInputAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = String(f.get("eventId") ?? "");
  const concepts = f.getAll("concepts").map(String);
  const colors = f.getAll("colors").map(String);
  const sentence = String(f.get("sentence") ?? "");
  try {
    await saveMyCreativeInput(actor, eventId, { concepts, colors, sentence });
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) revalidatePath(`/panel/etkinlik/${slug}/yaratici`);
    return { ok: "Yaratıcı girdin kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "creative" });
    return { error: message };
  }
}
