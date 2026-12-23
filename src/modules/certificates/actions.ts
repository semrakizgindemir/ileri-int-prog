"use server";

import { revalidatePath } from "next/cache";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { getEventsByIds } from "../events/service";
import { requireUser } from "../identity/context";
import type { CERTIFICATE_KINDS } from "./schema";
import { issueBulkCertificates, issueCertificate, revokeCertificate, saveCertificateTemplate } from "./service";

export type FormState = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function rev(eventId: string) {
  const slug = (await getEventsByIds([eventId]))[0]?.slug;
  if (slug) revalidatePath(`/panel/etkinlik/${slug}/sertifikalar`);
  revalidatePath("/panel");
}

export async function issueCertificateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    const cert = await issueCertificate(actor, eventId, {
      userId: str(f, "userId"),
      kind: str(f, "kind") as (typeof CERTIFICATE_KINDS)[number],
      skipEligibilityCheck: f.get("skipEligibilityCheck") === "1",
    });
    await rev(eventId);
    return { ok: `Sertifika düzenlendi (${cert.serial}).` };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "certificates" });
    return { error: message };
  }
}

export async function revokeCertificateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await revokeCertificate(actor, eventId, str(f, "certificateId"), str(f, "reason"));
    await rev(eventId);
    return { ok: "Sertifika iptal edildi; doğrulama sayfasında anında geçersiz görünür." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "certificates" });
    return { error: message };
  }
}

export async function issueBulkCertificatesAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  const kind = str(f, "kind");
  if (kind !== "participant" && kind !== "instructor" && kind !== "jury") {
    return { error: "Geçersiz toplu belge türü." };
  }
  try {
    const res = await issueBulkCertificates(actor, eventId, kind, {
      skipEligibilityCheck: f.get("skipEligibilityCheck") === "1",
    });
    await rev(eventId);
    return {
      ok: `Toplu düzenleme tamamlandı: ${res.issued} yeni belge üretildi, ${res.skipped} zaten mevcut, ${res.ineligible} koşul dışı.`,
    };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "certificates" });
    return { error: message };
  }
}

export async function saveCertificateTemplateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = str(f, "eventId");
  try {
    await saveCertificateTemplate(actor, eventId, { kind: str(f, "kind"), title: str(f, "title"), body: str(f, "body"), signer: str(f, "signer") });
    await rev(eventId);
    return { ok: "Şablon kaydedildi. Yeni belgelerde kullanılır." };
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("action failed", e, { module: "certificates" });
    return { error: message };
  }
}
