"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import {
  addDevlogEntry,
  answerSupportRequest,
  closeSupportRequest,
  createSupportRequest,
  createTeamTask,
  deleteTeamTask,
  extendSubmissionDeadline,
  setJamTheme,
  setSubmissionDeadline,
  setTeamGithubRepo,
  updateTeamTaskStatus,
} from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (!slug) return;
  revalidatePath(`/panel/etkinlik/${slug}`);
  revalidatePath(`/panel/etkinlik/${slug}/jam`);
}

export async function setThemeAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await setJamTheme(actor, eventId, { theme: str(f, "theme"), revealAt: str(f, "revealAt") });
    await rev(eventId);
    return { ok: "Yarışma teması kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function setDeadlineAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await setSubmissionDeadline(actor, eventId, { submissionDeadline: str(f, "submissionDeadline") });
    await rev(eventId);
    return { ok: "Teslim son tarihi kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function extendDeadlineAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await extendSubmissionDeadline(actor, eventId, { extendedDeadline: str(f, "extendedDeadline"), reason: str(f, "reason") });
    await rev(eventId);
    return { ok: "Teslim süresi uzatıldı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function addTaskAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const assigneeRaw = str(f, "assigneeId").trim();
  try {
    await createTeamTask(actor, eventId, str(f, "teamId"), {
      title: str(f, "title"),
      description: str(f, "description"),
      assigneeId: assigneeRaw || null,
    });
    await rev(eventId);
    return { ok: "Görev eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function deleteTaskAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await deleteTeamTask(actor, eventId, str(f, "teamId"), str(f, "taskId"));
    await rev(eventId);
    return { ok: "Görev silindi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function updateTaskStatusAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await updateTeamTaskStatus(actor, eventId, str(f, "teamId"), str(f, "taskId"), str(f, "status"));
    await rev(eventId);
    return { ok: "Görev durumu güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function addDevlogAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addDevlogEntry(actor, eventId, str(f, "teamId"), str(f, "body"));
    await rev(eventId);
    return { ok: "Devlog eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function setGithubRepoAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await setTeamGithubRepo(actor, eventId, str(f, "teamId"), str(f, "githubRepoUrl"));
    await rev(eventId);
    return { ok: "GitHub deposu kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function createSupportAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await createSupportRequest(actor, eventId, str(f, "teamId"), { category: str(f, "category"), subject: str(f, "subject"), body: str(f, "body") });
    await rev(eventId);
    return { ok: "Destek talebi oluşturuldu." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function answerSupportAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await answerSupportRequest(actor, eventId, str(f, "requestId"), str(f, "answer"));
    await rev(eventId);
    return { ok: "Destek talebi yanıtlandı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}

export async function closeSupportAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await closeSupportRequest(actor, eventId, str(f, "requestId"));
    await rev(eventId);
    return { ok: "Destek talebi kapatıldı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "jam" });
    return { error: message };
  }
}
