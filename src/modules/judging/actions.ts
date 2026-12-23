"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { parseLocalTR } from "@/lib/datetime";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import type { AWARD_KINDS } from "./schema";
import {
  approveJuryEvaluation,
  assignAwardWinner,
  assignJurorToGame,
  castPublicVote,
  configureResultsAndVoting,
  createAward,
  lockJuryCriteriaSet,
  removeJurorAssignment,
  saveJuryDraftScores,
  setJuryCriteria,
} from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const optDate = (s: string) => parseLocalTR(s) ?? null; // form değeri Türkiye saatidir

async function rev(eventId: string, gameSlug?: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) {
    revalidatePath(`/panel/etkinlik/${slug}/juri`);
    revalidatePath(`/etkinlik/${slug}/sonuclar`);
  }
  if (gameSlug) revalidatePath(`/oyun/${gameSlug}`);
}

export async function setCriteriaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const raw = JSON.parse(str(f, "criteriaJson")) as unknown;
    await setJuryCriteria(actor, eventId, raw);
    await rev(eventId);
    return { ok: "Jüri kriterleri kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function lockCriteriaAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await lockJuryCriteriaSet(actor, eventId);
    await rev(eventId);
    return { ok: "Kriter seti kilitlendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function assignJurorAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await assignJurorToGame(actor, eventId, { jurorId: str(f, "jurorId"), gameId: str(f, "gameId") });
    await rev(eventId);
    return { ok: "Jüri ataması kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function removeJurorAssignmentAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await removeJurorAssignment(actor, eventId, str(f, "assignmentId"));
    await rev(eventId);
    return { ok: "Jüri ataması kaldırıldı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function createAwardAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const rankRaw = str(f, "rankN").trim();
  try {
    await createAward(actor, eventId, {
      name: str(f, "name"),
      kind: str(f, "kind") as (typeof AWARD_KINDS)[number],
      rankN: rankRaw ? Number(rankRaw) : undefined,
    });
    await rev(eventId);
    return { ok: "Ödül kategorisi eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function assignAwardWinnerAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const placeRaw = str(f, "place").trim();
  try {
    await assignAwardWinner(actor, eventId, {
      awardId: str(f, "awardId"),
      gameId: str(f, "gameId"),
      place: placeRaw ? Number(placeRaw) : 1,
      note: str(f, "note"),
    });
    await rev(eventId);
    return { ok: "Ödül kazananı kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function configureVotingAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await configureResultsAndVoting(actor, eventId, {
      announceAt: optDate(str(f, "announceAt")),
      votingOpensAt: optDate(str(f, "votingOpensAt")),
      votingClosesAt: optDate(str(f, "votingClosesAt")),
    });
    await rev(eventId);
    return { ok: "Sonuç ve halk oylaması takvimi kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function saveJuryDraftAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const scores: Record<string, number> = {};
  for (const [k, v] of f.entries()) {
    if (k.startsWith("crit_") && String(v).trim() !== "") scores[k.slice(5)] = Number(v);
  }
  try {
    await saveJuryDraftScores(actor, eventId, str(f, "gameId"), { scores, feedback: str(f, "feedback") });
    await rev(eventId);
    return { ok: "Taslak puan kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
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
    if (status === 500) logError("action failed", e, { module: "judging" });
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
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}

export async function castVoteAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const gameSlug = str(f, "gameSlug") || undefined;
  try {
    await castPublicVote(actor, eventId, str(f, "gameId"));
    await rev(eventId, gameSlug);
    return { ok: "Favori oyun oyun kaydedildi!" };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "judging" });
    return { error: message };
  }
}
