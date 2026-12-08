"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { checkInWithQr, issueSessionQr, notifyLowAttendanceParticipants, recordManualAttendance } from "./service";

export type FormState = { error?: string; ok?: string };
export type QrIssueState = FormState & { qrToken?: string; expiresAtIso?: string; sessionTitle?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/yoklama`);
}

export async function issueQrAction(_prev: QrIssueState, f: FormData): Promise<QrIssueState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const { token, expiresAt, sessionTitle } = await issueSessionQr(actor, eventId, str(f, "sessionId"));
    return {
      ok: `"${sessionTitle}" için süreli QR kodu üretildi.`,
      qrToken: token,
      expiresAtIso: expiresAt.toISOString(),
      sessionTitle,
    };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "attendance" });
    return { error: message };
  }
}

export async function checkInQrAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await checkInWithQr(actor, eventId, str(f, "token"));
    await rev(eventId);
    return { ok: "Yoklaman alındı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "attendance" });
    return { error: message };
  }
}

export async function recordManualAttendanceAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await recordManualAttendance(actor, eventId, str(f, "sessionId"), {
      userId: str(f, "userId"),
      status: str(f, "status"),
      note: str(f, "note"),
      reason: str(f, "reason"),
    });
    await rev(eventId);
    return { ok: "Yoklama kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "attendance" });
    return { error: message };
  }
}

export async function notifyLowAttendanceAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const res = await notifyLowAttendanceParticipants(actor, eventId);
    if (res.totalAtRisk === 0) return { ok: "Eşik altında kalan katılımcı yok." };
    return { ok: `${res.notified} katılımcıya devam riski uyarısı gönderildi (toplam riskli: ${res.totalAtRisk}).` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "attendance" });
    return { error: message };
  }
}
