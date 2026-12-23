"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import { applyTeamFormation, moveTeamMember, previewTeamFormation, removeTeamMember, renameTeam, updateTeamProfile } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/takimlar`);
}

export async function previewTeamsAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const seedRaw = str(f, "seed").trim();
  try {
    const run = await previewTeamFormation(actor, eventId, seedRaw ? { seed: Number(seedRaw) } : {});
    await rev(eventId);
    return { ok: `${run.result.length} takımlı taslak oluşturuldu (tohum: ${run.seed}).` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "teams" });
    return { error: message };
  }
}

export async function applyTeamsAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const list = await applyTeamFormation(actor, eventId, str(f, "runId"));
    await rev(eventId);
    return { ok: `${list.length} takım kesinleştirildi.` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "teams" });
    return { error: message };
  }
}

export async function moveMemberAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await moveTeamMember(actor, eventId, { userId: str(f, "userId"), toTeamId: str(f, "toTeamId"), reason: str(f, "reason") });
    await rev(eventId);
    return { ok: "Üye taşındı." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "teams" });
    return { error: message };
  }
}

export async function removeMemberAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await removeTeamMember(actor, eventId, { userId: str(f, "userId"), reason: str(f, "reason") });
    await rev(eventId);
    return { ok: "Üye takımdan çıkarıldı; yetkileri anında güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "teams" });
    return { error: message };
  }
}

export async function renameTeamAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await renameTeam(actor, eventId, str(f, "teamId"), str(f, "name"));
    await rev(eventId);
    return { ok: "Takım adı güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "teams" });
    return { error: message };
  }
}

export async function updateTeamProfileAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await updateTeamProfile(actor, eventId, str(f, "teamId"), { logoUrl: str(f, "logoUrl"), profile: str(f, "profile") });
    await rev(eventId);
    return { ok: "Takım profili kaydedildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "teams" });
    return { error: message };
  }
}
