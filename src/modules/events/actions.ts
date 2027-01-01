"use server";

import { copyQuestions } from "../applications/service";
import { copyJuryCriteria } from "../judging/service";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { requireUser } from "../identity/context";
import { createShowcaseItem, deleteShowcaseItem, updateShowcaseItem, updateStages } from "./content-service";
import { STAGE_KINDS } from "./schema";
import { createEvent, restoreTheme, updateEvent, updateSettings, updateTheme } from "./service";
import { SETTINGS } from "./settings-catalog";

export type FormState = { error?: string; ok?: string };

function fail(e: unknown): FormState {
  const { status, message } = toPublicError(e);
  if (status === 500) logError("action failed", e, { module: "events" }); // ayrıntı yalnızca sunucu logunda
  return { error: message };
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function createEventAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  let slug: string;
  try {
    const copyFromId = str(f, "copyFromId");
    const created = await createEvent(actor, { slug: str(f, "slug"), name: str(f, "name"), year: str(f, "year"), copyFromId });
    slug = created.slug;
    // Sorular ve jüri kriterleri kendi modüllerinin kurallarından geçerek kopyalanır.
    if (copyFromId) {
      await copyQuestions(actor, copyFromId, created.id);
      await copyJuryCriteria(actor, copyFromId, created.id);
    }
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
      description: str(f, "description"), rules: str(f, "rules"), location: str(f, "location"), contact: str(f, "contact"),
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
      heroTitle: str(f, "heroTitle"), logoUrl: str(f, "logoUrl"), coverUrl: str(f, "coverUrl"), backgroundUrl: str(f, "backgroundUrl"),
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  return { ok: "Tema kaydedildi. Yalnızca bu etkinliği etkiler." };
}

export async function restoreThemeAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await restoreTheme(actor, str(f, "eventId"), Number(str(f, "versionId")));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  revalidatePath("/panel/etkinlik/[slug]/ayarlar/tema", "page");
  return { ok: "Tema geri yüklendi." };
}

export async function updateStagesAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await updateStages(actor, str(f, "eventId"), STAGE_KINDS.map((kind) => ({
      kind, startsAt: str(f, `${kind}_startsAt`), endsAt: str(f, `${kind}_endsAt`), isVisible: f.get(`${kind}_isVisible`) === "on",
    })));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  return { ok: "Aşamalar kaydedildi." };
}

const showcaseFields = (f: FormData) => ({
  title: str(f, "title"), body: str(f, "body"), url: str(f, "url"), imageUrl: str(f, "imageUrl"),
  sortOrder: str(f, "sortOrder") || "0", isVisible: f.get("isVisible") === "on",
});

export async function createShowcaseAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await createShowcaseItem(actor, str(f, "eventId"), { kind: str(f, "kind"), ...showcaseFields(f) });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  revalidatePath("/panel/etkinlik/[slug]/ayarlar/vitrin", "page");
  return { ok: "Eklendi." };
}

export async function updateShowcaseAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await updateShowcaseItem(actor, str(f, "itemId"), showcaseFields(f));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  return { ok: "Kaydedildi." };
}

export async function deleteShowcaseAction(_p: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await deleteShowcaseItem(actor, str(f, "itemId"));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/etkinlik/[slug]", "page");
  revalidatePath("/panel/etkinlik/[slug]/ayarlar/vitrin", "page");
  return { ok: "Kayıt silindi." };
}
