"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toPublicError } from "@/lib/errors";
import { requireUser } from "../identity/context";
import { createEvent, updateEvent, updateSettings, updateTheme } from "./service";
import { SETTINGS } from "./settings-catalog";

export type FormState = { error?: string; ok?: string };

function fail(e: unknown): FormState {
  const { status, message } = toPublicError(e);
  if (status === 500) console.error("action failed", e); // ayrıntı yalnızca sunucu logunda
  return { error: message };
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function createEventAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  let slug: string;
  try {
    slug = (await createEvent(actor, { slug: str(f, "slug"), name: str(f, "name"), year: str(f, "year") })).slug;
  } catch (e) {
    return fail(e);
  }
  redirect(`/panel/etkinlik/${slug}/ayarlar`);
}

export async function updateEventAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    const e = await updateEvent(actor, str(f, "eventId"), {
      name: str(f, "name"), year: str(f, "year"), status: str(f, "status"), kind: str(f, "kind"), tagline: str(f, "tagline"),
      description: str(f, "description"), rules: str(f, "rules"),
      applicationDeadline: str(f, "applicationDeadline"), startsAt: str(f, "startsAt"), endsAt: str(f, "endsAt"),
    });
    revalidatePath(`/etkinlik/${e.slug}`);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/");
  return { ok: "Etkinlik bilgileri kaydedildi." };
}

export async function updateSettingsAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    // Yalnızca katalogdaki anahtarlar okunur; formda fazladan alan olsa da yok sayılır.
    await updateSettings(actor, str(f, "eventId"), Object.fromEntries(Object.keys(SETTINGS).map((k) => [k, str(f, k)])));
  } catch (e) {
    return fail(e);
  }
  return { ok: "Ayarlar kaydedildi." };
}

export async function updateThemeAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await updateTheme(actor, str(f, "eventId"), {
      palette: str(f, "palette"), font: str(f, "font"), homeLayout: str(f, "homeLayout"),
      heroTitle: str(f, "heroTitle"), logoUrl: str(f, "logoUrl"), coverUrl: str(f, "coverUrl"),
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  return { ok: "Tema kaydedildi. Yalnızca bu etkinliği etkiler." };
}
