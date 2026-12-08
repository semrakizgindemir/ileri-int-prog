"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import {
  addTrainingMaterial,
  answerTrainingQuestion,
  askTrainingQuestion,
  assignSessionInstructor,
  createTrainingSession,
  deleteTrainingMaterial,
  deleteTrainingSession,
  removeSessionInstructor,
  submitTrainingFeedback,
  updateTrainingSession,
} from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/egitim`);
}

export async function createSessionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await createTrainingSession(actor, eventId, {
      title: str(f, "title"),
      description: str(f, "description"),
      location: str(f, "location"),
      startsAt: str(f, "startsAt"),
      endsAt: str(f, "endsAt"),
    });
    await rev(eventId);
    return { ok: "Eğitim oturumu eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function addMaterialAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addTrainingMaterial(actor, eventId, str(f, "sessionId"), {
      title: str(f, "title"),
      kind: str(f, "kind"),
      url: str(f, "url"),
      body: str(f, "body"),
    });
    await rev(eventId);
    return { ok: "Materyal eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function askQuestionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await askTrainingQuestion(actor, eventId, str(f, "sessionId"), { question: str(f, "question") });
    await rev(eventId);
    return { ok: "Sorun eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function answerQuestionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await answerTrainingQuestion(actor, eventId, str(f, "sessionId"), str(f, "questionId"), { answer: str(f, "answer") });
    await rev(eventId);
    return { ok: "Yanıt kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function submitFeedbackAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await submitTrainingFeedback(actor, eventId, str(f, "sessionId"), { rating: str(f, "rating"), comment: str(f, "comment") });
    await rev(eventId);
    return { ok: "Değerlendirmen kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function assignInstructorAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await assignSessionInstructor(actor, eventId, str(f, "sessionId"), {
      userId: str(f, "userId"),
      role: str(f, "role"),
    });
    await rev(eventId);
    return { ok: "Eğitmen oturuma atandı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function deleteSessionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await deleteTrainingSession(actor, eventId, str(f, "sessionId"));
    await rev(eventId);
    return { ok: "Eğitim oturumu silindi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function updateSessionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await updateTrainingSession(actor, eventId, str(f, "sessionId"), {
      title: str(f, "title"),
      description: str(f, "description"),
      location: str(f, "location"),
      startsAt: str(f, "startsAt"),
      endsAt: str(f, "endsAt"),
    });
    await rev(eventId);
    return { ok: "Eğitim oturumu güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function removeInstructorAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await removeSessionInstructor(actor, eventId, str(f, "sessionId"), str(f, "userId"));
    await rev(eventId);
    return { ok: "Eğitmen oturumdan çıkarıldı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}

export async function deleteMaterialAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await deleteTrainingMaterial(actor, eventId, str(f, "sessionId"), str(f, "materialId"));
    await rev(eventId);
    return { ok: "Materyal silindi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "training" });
    return { error: message };
  }
}
