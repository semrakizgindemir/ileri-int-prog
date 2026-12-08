"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { toPublicError } from "@/lib/errors";
import { requireUser } from "../identity/context";
import { getEventsByIds } from "../events/service";
import { processOutbox } from "../notifications/service";
import { saveApplication } from "./service";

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
    });
    if (created) after(() => processOutbox()); // onay e-postası kuyruktan gönderilir (başarısızsa yeniden denenir)
    const slug = (await getEventsByIds([eventId]))[0]?.slug;
    if (slug) revalidatePath(`/etkinlik/${slug}/basvuru`);
    return { ok: created ? "Başvurun alındı. Onay e-postası gönderiliyor." : "Başvurun güncellendi." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("action failed", e);
    return { error: message };
  }
}
