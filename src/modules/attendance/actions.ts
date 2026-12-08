"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { checkInWithQr, issueSessionQr, recordManualAttendance } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/yoklama`);
}

export async function issueQrAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const { token, expiresAt } = await issueSessionQr(actor, eventId, str(f, "sessionId"));
    return { ok: `QR Jetonu: ${token} (Son geçerlilik: ${expiresAt.toISOString()})` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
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
    if (status === 500) console.error("action failed", e);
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
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}
