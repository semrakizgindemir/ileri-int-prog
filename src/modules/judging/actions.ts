"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { approveJuryEvaluation, castPublicVote, configureResultsAndVoting, saveJuryDraftScores } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (!slug) return;
  revalidatePath(`/panel/etkinlik/${slug}/juri`);
  revalidatePath(`/etkinlik/${slug}/sonuclar`);
}

export async function saveJuryDraftAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const scores: Record<string, number> = {};
  for (const [k, v] of f.entries()) {
    if (k.startsWith("crit_")) scores[k.slice(5)] = Number(v);
  }
  try {
    await saveJuryDraftScores(actor, eventId, str(f, "gameId"), { scores, feedback: str(f, "feedback") });
    await rev(eventId);
    return { ok: "Taslak puan kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}

export async function approveJuryEvalAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await approveJuryEvaluation(actor, eventId, str(f, "gameId"));
    await rev(eventId);
    return { ok: "Değerlendirme onaylandı ve kilitlendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}

export async function publishResultsAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await configureResultsAndVoting(actor, eventId, { resultsPublished: true });
    await rev(eventId);
    return { ok: "Sonuçlar yayınlandı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}

export async function castVoteAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await castPublicVote(actor, eventId, str(f, "gameId"));
    await rev(eventId);
    return { ok: "Oyun kaydedildi!" };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}
