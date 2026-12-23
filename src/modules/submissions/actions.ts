"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { finalizeGameVersion, reviewGamePublication, upsertGame } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/oyun`);
}

export async function saveGameAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await upsertGame(actor, eventId, str(f, "teamId"), {
      title: str(f, "title"),
      description: str(f, "description"),
      genre: str(f, "genre"),
      engine: str(f, "engine"),
      githubUrl: str(f, "githubUrl"),
      technologies: str(f, "technologies"),
      howToPlay: str(f, "howToPlay"),
      memberTasks: str(f, "memberTasks"),
      coverUrl: str(f, "coverUrl"),
      screenshots: [0, 1, 2, 3, 4, 5].map((i) => str(f, `screenshot${i}`)).filter(Boolean),
      videoUrl: str(f, "videoUrl"),
      downloadUrl: str(f, "downloadUrl"),
    });
    await rev(eventId);
    return { ok: "Oyun bilgileri kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "submissions" });
    return { error: message };
  }
}

export async function finalizeVersionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await finalizeGameVersion(actor, eventId, str(f, "teamId"), str(f, "versionId"));
    await rev(eventId);
    return { ok: "Sürüm jüri için kesinleştirildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "submissions" });
    return { error: message };
  }
}

export async function reviewGamePublishAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const decision = str(f, "decision") === "published" ? "published" : "rejected";
  try {
    await reviewGamePublication(actor, eventId, str(f, "gameId"), decision, str(f, "note"));
    await rev(eventId);
    return { ok: decision === "published" ? "Oyun yayınlandı." : "Yayın reddedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "submissions" });
    return { error: message };
  }
}
