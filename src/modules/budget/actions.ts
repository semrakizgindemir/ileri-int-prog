"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import {
  addBudgetLine,
  addInventoryItem,
  addSponsorContribution,
  recordExpense,
  updateInventoryItem,
  updateSponsorStatus,
  voidExpense,
} from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const tlToKurus = (raw: string) => Math.round(Number(raw.replace(",", ".")) * 100);

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/butce`);
}

export async function addSponsorAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addSponsorContribution(actor, eventId, {
      sponsorName: str(f, "sponsorName"),
      kind: str(f, "kind"),
      amountKurus: tlToKurus(str(f, "amountTl")),
      description: str(f, "description") || undefined,
      status: str(f, "status"),
    });
    await rev(eventId);
    return { ok: "Sponsor katkısı eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}

export async function addBudgetLineAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addBudgetLine(actor, eventId, {
      category: str(f, "category"),
      title: str(f, "title"),
      type: str(f, "type"),
      plannedKurus: tlToKurus(str(f, "plannedTl")),
    });
    await rev(eventId);
    return { ok: "Bütçe kalemi eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}

export async function recordExpenseAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const lineId = str(f, "lineId").trim() || null;
  try {
    await recordExpense(actor, eventId, {
      lineId,
      amountKurus: tlToKurus(str(f, "amountTl")),
      description: str(f, "description"),
    });
    await rev(eventId);
    return { ok: "Gider kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}

export async function voidExpenseAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await voidExpense(actor, eventId, str(f, "expenseId"), str(f, "reason"));
    await rev(eventId);
    return { ok: "Gider gerekçeyle iptal edildi (kayıt korunur)." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}

export async function addInventoryAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await addInventoryItem(actor, eventId, {
      name: str(f, "name"),
      quantity: str(f, "quantity"),
      unitCostKurus: tlToKurus(str(f, "unitCostTl")),
      owner: str(f, "owner"),
    });
    await rev(eventId);
    return { ok: "Envanter kalemi eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}

export async function updateSponsorStatusAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await updateSponsorStatus(actor, eventId, str(f, "sponsorId"), str(f, "status"));
    await rev(eventId);
    return { ok: "Sponsor durumu güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}

export async function updateInventoryAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await updateInventoryItem(actor, eventId, str(f, "itemId"), {
      quantity: str(f, "quantity"),
      owner: str(f, "owner"),
    });
    await rev(eventId);
    return { ok: "Envanter kalemi güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "budget" });
    return { error: message };
  }
}
