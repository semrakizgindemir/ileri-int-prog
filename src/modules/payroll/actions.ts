"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { addPayrollAdjustment, approvePayrollEntry, markPayrollPaid, setUserHourlyRate, upsertPayrollEntry } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/ucretler`);
}

export async function setRateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await setUserHourlyRate(actor, eventId, { userId: str(f, "userId"), hourlyRate: str(f, "hourlyRate") });
    await rev(eventId);
    return { ok: "Saatlik ücret kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "payroll" });
    return { error: message };
  }
}

export async function upsertPayrollAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await upsertPayrollEntry(actor, eventId, {
      sessionId: str(f, "sessionId"),
      userId: str(f, "userId"),
      role: str(f, "role"),
      actualMinutes: str(f, "actualMinutes"),
    });
    await rev(eventId);
    return { ok: "Hakediş kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "payroll" });
    return { error: message };
  }
}

export async function approvePayrollAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await approvePayrollEntry(actor, eventId, str(f, "entryId"));
    await rev(eventId);
    return { ok: "Hakediş onaylandı ve kilitlendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "payroll" });
    return { error: message };
  }
}

export async function markPaidAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await markPayrollPaid(actor, eventId, str(f, "entryId"), { paymentRef: str(f, "paymentRef") });
    await rev(eventId);
    return { ok: "Ödendi olarak işaretlendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "payroll" });
    return { error: message };
  }
}

export async function addAdjustmentAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addPayrollAdjustment(actor, eventId, str(f, "entryId"), { deltaMinutes: str(f, "deltaMinutes"), reason: str(f, "reason") });
    await rev(eventId);
    return { ok: "Düzeltme kaydı eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "payroll" });
    return { error: message };
  }
}
