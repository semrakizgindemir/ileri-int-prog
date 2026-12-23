"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { requireUser } from "../identity/context";
import { getEventsByIds } from "../events/service";
import { processOutbox } from "../notifications/service";
import { addQuestion, removeQuestion, createDepartment, createFaculty, deleteDepartment, deleteFaculty, saveApplication, withdrawApplication } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function saveApplicationAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const { created } = await saveApplication(actor, eventId, {
      fullName: str(f, "fullName"), studentNo: str(f, "studentNo"), phone: str(f, "phone"),
      facultyId: str(f, "facultyId"), departmentId: str(f, "departmentId"), grade: str(f, "grade"), gpa: str(f, "gpa"),
      category: str(f, "category"), transcriptFileId: str(f, "transcriptFileId"),
      githubUsername: str(f, "githubUsername"), portfolioUrl: str(f, "portfolioUrl"),
      experience: str(f, "experience"), technologies: str(f, "technologies"), motivation: str(f, "motivation"),
      answers: Object.fromEntries([...f.keys()].filter((k) => k.startsWith("q_")).map((k) => [k.slice(2), str(f, k)])),
    });
    if (created) after(() => processOutbox()); // onay e-postası kuyruktan gönderilir (başarısızsa yeniden denenir)
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) revalidatePath(`/etkinlik/${slug}/basvuru`);
    return { ok: created ? "Başvurun alındı. Onay e-postası gönderiliyor." : "Başvurun güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}

export async function withdrawApplicationAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await withdrawApplication(actor, eventId);
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) revalidatePath(`/etkinlik/${slug}/basvuru`);
    revalidatePath("/panel");
    return { ok: "Başvurun geri çekildi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}

export async function addQuestionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await addQuestion(actor, str(f, "eventId"), { label: str(f, "label"), required: f.get("required") === "on" });
    revalidatePath("/panel/etkinlik/[slug]/ayarlar/kurallar", "page");
    return { ok: "Soru eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}

export async function removeQuestionAction(f: FormData): Promise<void> {
  const { actor } = await requireUser();
  await removeQuestion(actor, str(f, "eventId"), str(f, "questionId"));
  revalidatePath("/panel/etkinlik/[slug]/ayarlar/kurallar", "page");
}

export async function createFacultyAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await createFaculty(actor, { name: str(f, "name"), sortOrder: str(f, "sortOrder") || "0" });
    revalidatePath("/panel/yonetim/fakulteler");
    return { ok: "Fakülte eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}

export async function deleteFacultyAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await deleteFaculty(actor, str(f, "facultyId"));
    revalidatePath("/panel/yonetim/fakulteler");
    return { ok: "Fakülte silindi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}

export async function createDepartmentAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await createDepartment(actor, { facultyId: str(f, "facultyId"), name: str(f, "name"), sortOrder: str(f, "sortOrder") || "0" });
    revalidatePath("/panel/yonetim/fakulteler");
    return { ok: "Bölüm eklendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}

export async function deleteDepartmentAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await deleteDepartment(actor, str(f, "departmentId"));
    revalidatePath("/panel/yonetim/fakulteler");
    return { ok: "Bölüm silindi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "applications" });
    return { error: message };
  }
}
