"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import {
  autoAssignSelection,
  previewAutoAssign,
  createCriterion,
  deleteCriterion,
  refreshGithubSnapshot,
  saveEvaluation,
  setManualDecision,
  verifyStudentStatus,
} from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function revalidateSelection(eventId: string, applicationId?: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (!slug) return;
  revalidatePath(`/panel/etkinlik/${slug}/basvurular`);
  if (applicationId) revalidatePath(`/panel/etkinlik/${slug}/basvurular/${applicationId}`);
}

export async function createCriterionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await createCriterion(actor, eventId, {
      name: str(f, "name"),
      weight: str(f, "weight"),
      maxScore: str(f, "maxScore") || "100",
      sortOrder: str(f, "sortOrder") || "0",
    });
    await revalidateSelection(eventId);
    return { ok: "Kriter eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}

export async function deleteCriterionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await deleteCriterion(actor, eventId, str(f, "criterionId"));
    await revalidateSelection(eventId);
    return { ok: "Kriter silindi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}

export async function verifyStudentStatusAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const applicationId = str(f, "applicationId");
  try {
    await verifyStudentStatus(actor, eventId, applicationId, { studentStatus: str(f, "studentStatus") });
    await revalidateSelection(eventId, applicationId);
    return { ok: "Öğrenci durumu güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}

export async function saveEvaluationAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const applicationId = str(f, "applicationId");
  const scores: Record<string, string> = {};
  for (const [k, v] of f.entries()) {
    if (k.startsWith("score_")) scores[k.slice(6)] = String(v);
  }
  try {
    await saveEvaluation(actor, eventId, applicationId, { scores, privateNote: str(f, "privateNote") });
    await revalidateSelection(eventId, applicationId);
    return { ok: "Değerlendirme kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}

export async function refreshGithubAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const applicationId = str(f, "applicationId");
  try {
    const snap = await refreshGithubSnapshot(actor, eventId, applicationId);
    await revalidateSelection(eventId, applicationId);
    return snap.status === "ok"
      ? { ok: `GitHub güncellendi (puan: ${snap.computedScore ?? "-"}).` }
      : { error: `GitHub alınamadı (${snap.errorMessage ?? snap.status}); değerlendirmeye devam edebilirsin.` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}

/** Onay penceresinin metni: kaydetmeden önce sonucu gösterir. Hata varsa null döner, asıl işlem hatayı kendisi söyler. */
export async function previewAutoAssignAction(f: FormData): Promise<string | null> {
  const { actor } = await requireUser();
  try {
    const c = await previewAutoAssign(actor, str(f, "eventId"));
    return `Bugünkü puanlara göre ${c.accepted} asil, ${c.waitlisted} yedek, ${c.rejected} ret çıkıyor. Önceki otomatik kararların yerine geçer${c.manual ? `, elle verdiğin ${c.manual} karar değişmez` : ""}. Adaylara henüz mesaj gitmez.${c.unscored ? ` Dikkat: ${c.unscored} aday henüz puanlanmadı.` : ""}`;
  } catch {
    return null;
  }
}

export async function autoAssignSelectionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const res = await autoAssignSelection(actor, eventId);
    await revalidateSelection(eventId);
    return { ok: `Sıralama tamamlandı: ${res.accepted} asil, ${res.waitlisted} yedek, ${res.rejected} ret.` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}

export async function setManualDecisionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const applicationId = str(f, "applicationId");
  const rankRaw = str(f, "rankOrder").trim();
  try {
    await setManualDecision(actor, eventId, applicationId, {
      decision: str(f, "decision"),
      reason: str(f, "reason"),
      ...(rankRaw ? { rankOrder: rankRaw } : {}),
    });
    await revalidateSelection(eventId, applicationId);
    return { ok: "Manuel karar kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "selection" });
    return { error: message };
  }
}
