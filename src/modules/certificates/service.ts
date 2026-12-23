import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { systemClock, type Clock } from "@/lib/clock";
import { formatDateTR } from "@/lib/datetime";
import { db, isUniqueViolation } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError, conflict, notFound, validationError } from "@/lib/errors";
import { computeAttendanceRate } from "../attendance/rate";
import { attendanceRecords } from "../attendance/schema";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getEventsByIds, getSetting } from "../events/service";
import { can, type Actor, type Role } from "../identity/authorization";
import { eventMemberships, users } from "../identity/schema";
import { enqueueEmail } from "../notifications/service";
import { games } from "../submissions/schema";
import { teamMembers } from "../teams/schema";
import { trainingSessions } from "../training/schema";
import { renderCertificatePdf } from "./pdf";
import { CERTIFICATE_KINDS, certificates, certificateTemplates } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const KIND_LABELS: Record<(typeof CERTIFICATE_KINDS)[number], string> = {
  participant: "Katılım Sertifikası",
  winner: "Başarı ve Ödül Sertifikası",
  instructor: "Eğitmen Teşekkür Belgesi",
  assistant: "Yardımcı Eğitmen Teşekkür Belgesi",
  jury: "Jüri Teşekkür Belgesi",
};

const DEFAULT_BODY: Record<(typeof CERTIFICATE_KINDS)[number], string> = {
  participant: "{{etkinlik}} eğitim kampı ve oyun geliştirme yarışmasına katılımından dolayı bu belge verilmiştir.",
  winner: "{{etkinlik}} oyun geliştirme yarışmasında gösterdiği başarıdan dolayı bu belge verilmiştir.",
  instructor: "{{etkinlik}} eğitim kampında verdiği eğitim için teşekkür ederiz.",
  assistant: "{{etkinlik}} eğitim kampına yardımcı eğitmen olarak verdiği destek için teşekkür ederiz.",
  jury: "{{etkinlik}} jürisinde görev aldığı için teşekkür ederiz.",
};

const templateSchema = z.object({
  kind: z.enum(CERTIFICATE_KINDS, "Belge türü seçin."),
  title: z.string().trim().min(2, "Başlık en az 2 karakter olmalı.").max(80),
  body: z.string().trim().min(10, "Metin en az 10 karakter olmalı.").max(600),
  signer: z.string().trim().max(120).default(""),
}).strict();

export async function listCertificateTemplates(actor: Actor, eventId: string) {
  if (!can(actor, "certificate.manage", { eventId })) throw notFound();
  const custom = new Map((await db().select().from(certificateTemplates).where(eq(certificateTemplates.eventId, eventId))).map((r) => [r.kind, r]));
  return CERTIFICATE_KINDS.map((kind) => ({
    kind,
    label: KIND_LABELS[kind],
    title: custom.get(kind)?.title ?? KIND_LABELS[kind],
    body: custom.get(kind)?.body ?? DEFAULT_BODY[kind],
    signer: custom.get(kind)?.signer ?? "",
  }));
}

export async function saveCertificateTemplate(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "certificate.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = templateSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  await db().transaction(async (tx) => {
    await tx.insert(certificateTemplates).values({ eventId, ...p.data, updatedBy: actor.userId })
      .onConflictDoUpdate({ target: [certificateTemplates.eventId, certificateTemplates.kind], set: { ...p.data, updatedBy: actor.userId } });
    await recordAudit({ actorUserId: actor.userId, action: "certificate.template", resourceType: "event", resourceId: eventId, eventId, metadata: { kind: p.data.kind } }, tx);
  });
}

/** Katılımcı sertifika koşulu: devam oranı ≥ attendance.min_rate ve (ayardan açıksa) teslim edilmiş oyun. */
export async function checkParticipantCertificateEligibility(eventId: string, userId: string): Promise<{ eligible: boolean; reason?: string }> {
  const [minRate, reqSub, sessions, records] = await Promise.all([
    getSetting(eventId, "attendance.min_rate"),
    getSetting(eventId, "certificate.require_submission"),
    db().select({ id: trainingSessions.id }).from(trainingSessions).where(eq(trainingSessions.eventId, eventId)),
    db().select({ status: attendanceRecords.status }).from(attendanceRecords).where(and(eq(attendanceRecords.eventId, eventId), eq(attendanceRecords.userId, userId))),
  ]);

  const calc = computeAttendanceRate({ totalSessions: sessions.length, statuses: records.map((r) => r.status) });
  if (calc.rate !== null && calc.rate < minRate) {
    return { eligible: false, reason: `Devam oranı yetersiz (%${calc.rate} < %${minRate}).` };
  }

  if (reqSub === 1) {
    const submitted = await db()
      .select({ id: games.id })
      .from(games)
      .innerJoin(teamMembers, eq(teamMembers.teamId, games.teamId))
      .where(and(eq(games.eventId, eventId), eq(teamMembers.userId, userId), isNull(teamMembers.leftAt), isNotNull(games.finalVersionId)));
    const hasSubmittedGame = submitted.length > 0;
    if (!hasSubmittedGame) return { eligible: false, reason: "Oyun teslimi koşulu sağlanmadı." };
  }

  return { eligible: true };
}

/** Benzersiz seri no + 128-bit tahmin edilemez QR doğrulama koduyla sertifika düzenler (PDF 16). */
export async function issueCertificate(
  actor: Actor,
  eventId: string,
  input: { userId: string; kind: (typeof CERTIFICATE_KINDS)[number]; skipEligibilityCheck?: boolean },
  clock: Clock = systemClock,
) {
  if (!can(actor, "certificate.manage", { eventId })) throw notFound();
  if (!isUuid(input.userId)) throw notFound();
  const event = (await getEventsByIds([eventId]))[0];
  if (!event) throw notFound();
  const [user] = await db().select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw notFound("Kullanıcı bulunamadı.");

  if (input.kind === "participant" && !input.skipEligibilityCheck) {
    const check = await checkParticipantCertificateEligibility(eventId, user.id);
    if (!check.eligible) throw validationError(check.reason ?? "Sertifika koşulları sağlanmıyor.");
  }

  const now = clock.now();
  const verifyCode = randomBytes(16).toString("base64url"); // 128-bit entropi, tahmin edilemez
  const serial = `BAUN-${event.year}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const [template] = await db().select().from(certificateTemplates).where(and(eq(certificateTemplates.eventId, eventId), eq(certificateTemplates.kind, input.kind)));
  const snapshot = {
    title: template?.title ?? KIND_LABELS[input.kind],
    body: (template?.body ?? DEFAULT_BODY[input.kind]).replaceAll("{{etkinlik}}", event.name).replaceAll("{{ad}}", user.fullName),
    signer: template?.signer ?? "",
    fullName: user.fullName,
    eventName: event.name,
    eventYear: event.year,
    kindLabel: KIND_LABELS[input.kind],
    issuedDateTR: formatDateTR(now, { day: "numeric", month: "long", year: "numeric" }),
  };

  try {
    return await db().transaction(async (tx) => {
      const [row] = await tx
        .insert(certificates)
        .values({
          eventId,
          userId: user.id,
          kind: input.kind,
          serial,
          verifyCode,
          status: "valid",
          snapshot,
          issuedBy: actor.userId,
          issuedAt: now,
        })
        .returning();
      await recordAudit({ actorUserId: actor.userId, action: "certificate.issue", resourceType: "certificate", resourceId: row!.id, eventId, metadata: { kind: input.kind, serial } }, tx);
      return row!;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu kullanıcı için bu türde geçerli bir sertifika zaten var.");
    throw e;
  }
}

/** Seçilen rol grubundaki uygun tüm üyelere tek seferde toplu sertifika düzenler. */
export async function issueBulkCertificates(
  actor: Actor,
  eventId: string,
  kind: "participant" | "instructor" | "assistant" | "jury",
  opts: { skipEligibilityCheck?: boolean } = {},
  clock: Clock = systemClock,
) {
  if (!can(actor, "certificate.manage", { eventId })) throw notFound();
  const roles: Role[] =
    kind === "participant"
      ? ["participant"]
      : kind === "instructor"
        ? ["instructor"]
        : kind === "assistant"
          ? ["assistant_instructor"]
          : ["jury"];

  const rows = await db()
    .select({ userId: eventMemberships.userId })
    .from(eventMemberships)
    .where(and(eq(eventMemberships.eventId, eventId), inArray(eventMemberships.role, roles)));
  const userIds = [...new Set(rows.map((r) => r.userId))];

  let issued = 0;
  let skipped = 0;
  let ineligible = 0;
  for (const userId of userIds) {
    try {
      await issueCertificate(actor, eventId, { userId, kind, skipEligibilityCheck: opts.skipEligibilityCheck }, clock);
      issued += 1;
    } catch (e) {
      if (e instanceof AppError && e.status === 409) skipped += 1;
      else if (e instanceof AppError && e.status === 400) ineligible += 1;
      else throw e;
    }
  }
  await recordAudit({
    actorUserId: actor.userId,
    action: "certificate.bulk_issue",
    resourceType: "event",
    resourceId: eventId,
    eventId,
    metadata: { kind, issued, skipped, ineligible, total: userIds.length },
  });
  return { issued, skipped, ineligible, total: userIds.length };
}

/**
 * Kabul 22: İptal edilen belge doğrulamada ANINDA geçersiz görünür.
 * Gerekçe zorunludur; zorunlu bilgilendirme e-postası outbox'a yazılır.
 */
export async function revokeCertificate(actor: Actor, eventId: string, certificateId: string, reason: string, clock: Clock = systemClock) {
  if (!can(actor, "certificate.manage", { eventId })) throw notFound();
  if (!isUuid(certificateId)) throw notFound();
  const trimmed = reason.trim();
  if (trimmed.length < 5 || trimmed.length > 300) throw validationError("İptal gerekçesi 5–300 karakter olmalı.");

  return db().transaction(async (tx) => {
    const [cert] = await tx.select().from(certificates).where(and(eq(certificates.id, certificateId), eq(certificates.eventId, eventId))).limit(1);
    if (!cert) throw notFound();
    if (cert.status === "revoked") throw conflict("Bu sertifika zaten iptal edilmiş.");
    const [updated] = await tx
      .update(certificates)
      .set({ status: "revoked", revokedBy: actor.userId, revokedAt: clock.now(), revokeReason: trimmed })
      .where(eq(certificates.id, cert.id))
      .returning();
    await recordAudit({ actorUserId: actor.userId, action: "certificate.revoke", resourceType: "certificate", resourceId: cert.id, eventId, metadata: { serial: cert.serial } }, tx);
    const [u] = await tx.select({ email: users.email }).from(users).where(eq(users.id, cert.userId)).limit(1);
    if (u) {
      await enqueueEmail({ to: u.email, template: "certificate_revoked", payload: { serial: cert.serial, eventName: cert.snapshot.eventName } }, clock, tx);
    }
    return updated!;
  });
}

/** Herkese açık QR / kod doğrulaması (oturumsuz, kabul 22). Bilinmeyen kod = null (keşfedilemez). */
export async function verifyCertificateByCode(code: string) {
  const clean = code.trim();
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(clean)) return null;
  const [cert] = await db().select().from(certificates).where(eq(certificates.verifyCode, clean)).limit(1);
  if (!cert) return null;
  return {
    valid: cert.status === "valid",
    status: cert.status,
    serial: cert.serial,
    snapshot: cert.snapshot,
    issuedAt: cert.issuedAt,
    revokedAt: cert.revokedAt,
  };
}

/** Sertifika PDF indir (yalnızca sahibi veya `certificate.manage` yetkilisi; başkasınınki 404). */
export async function downloadCertificatePdf(actor: Actor, certificateId: string) {
  if (!isUuid(certificateId)) throw notFound();
  const [cert] = await db().select().from(certificates).where(eq(certificates.id, certificateId)).limit(1);
  if (!cert) throw notFound();
  const isOwner = cert.userId === actor.userId;
  const isManager = can(actor, "certificate.manage", { eventId: cert.eventId });
  if (!isOwner && !isManager) throw notFound();

  const verifyUrl = `${env().APP_URL}/sertifika/${cert.verifyCode}`;
  const pdf = renderCertificatePdf({
    serial: cert.serial,
    fullName: cert.snapshot.fullName,
    eventName: cert.snapshot.eventName,
    title: cert.snapshot.title ?? cert.snapshot.kindLabel,
    body: cert.snapshot.body ?? "",
    signer: cert.snapshot.signer ?? "",
    issuedDateTR: cert.snapshot.issuedDateTR,
    verifyUrl,
    revoked: cert.status === "revoked",
  });
  return { cert, pdf };
}

export async function listEventCertificates(actor: Actor, eventId: string) {
  if (!can(actor, "certificate.manage", { eventId })) throw notFound();
  return db().select().from(certificates).where(eq(certificates.eventId, eventId)).orderBy(desc(certificates.issuedAt));
}

export async function listMyCertificates(actor: Actor, eventId?: string) {
  return db()
    .select()
    .from(certificates)
    .where(eventId ? and(eq(certificates.userId, actor.userId), eq(certificates.eventId, eventId)) : eq(certificates.userId, actor.userId))
    .orderBy(desc(certificates.issuedAt));
}
