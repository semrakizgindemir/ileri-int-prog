import "server-only";
import { z } from "zod";
import { inArray } from "drizzle-orm";
import { systemClock, type Clock } from "@/lib/clock";
import { db, isUniqueViolation } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getEventsByIds, getSetting } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { users } from "../identity/schema";
import { inAppNotifications } from "../notifications/schema";
import { signQrToken, verifyQrToken } from "./qr";
import { computeAttendanceRate } from "./rate";
import * as repo from "./repo";
import { ATTENDANCE_STATUSES } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const manualSchema = z.object({
  userId: z.uuid("Katılımcı seçin."),
  status: z.enum(ATTENDANCE_STATUSES, "Geçerli bir yoklama durumu seçin."),
  note: z.string().trim().max(500).transform((v) => v || null).optional().default(null),
  reason: z.string().trim().max(300).transform((v) => v || null).optional().default(null),
}).strict();

/** Oturum için kısa ömürlü, imzalı QR yoklama kodu üretir (TTL ayardan). */
export async function issueSessionQr(actor: Actor, eventId: string, sessionId: string, clock: Clock = systemClock) {
  if (!can(actor, "attendance.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId)) throw notFound();
  const session = await repo.findSessionInEvent(eventId, sessionId);
  if (!session) throw notFound();
  const ttl = await getSetting(eventId, "attendance.qr_ttl_seconds");
  const signed = signQrToken(eventId, sessionId, ttl, clock);
  await recordAudit({ actorUserId: actor.userId, action: "attendance.qr_issue", resourceType: "training_session", resourceId: sessionId, eventId, metadata: { ttl } });
  return { ...signed, sessionTitle: session.title };
}

/**
 * Katılımcının QR ile yoklama vermesi.
 * - Kabul 08: süresi dolmuş veya sahte QR reddedilir.
 * - Kabul 09: mükerrer yoklama DB UNIQUE(session_id, user_id) ile reddedilir.
 */
export async function checkInWithQr(actor: Actor, eventId: string, token: string, clock: Clock = systemClock) {
  if (!can(actor, "attendance.checkin", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!token.trim()) throw validationError("Önce QR kodu okut ya da kodu yaz.");
  const v = verifyQrToken(token, clock);
  if (!v.ok) throw validationError(v.reason === "expired" ? "QR yoklama kodunun süresi doldu." : "Geçersiz QR yoklama kodu.");
  if (v.eventId !== eventId) throw validationError("Bu QR kod başka bir etkinliğe ait.");
  if (!(await repo.findSessionInEvent(eventId, v.sessionId))) throw notFound();

  try {
    return await db().transaction(async (tx) => {
      const row = await repo.insertRecord(
        { eventId, sessionId: v.sessionId, userId: actor.userId, status: "present", method: "qr", note: null, recordedBy: actor.userId },
        tx,
      );
      await repo.insertHistory({ recordId: row.id, previousStatus: null, newStatus: "present", changedBy: actor.userId, reason: "QR yoklama" }, tx);
      await recordAudit({ actorUserId: actor.userId, action: "attendance.qr_checkin", resourceType: "attendance", resourceId: row.id, eventId }, tx);
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu oturum için yoklaman zaten alındı.");
    throw e;
  }
}

/** Organizatör / eğitmen manuel yoklama kaydı veya durum değişikliği (geçmiş kayıt altına alınır). */
export async function recordManualAttendance(actor: Actor, eventId: string, sessionId: string, input: unknown, clock: Clock = systemClock) {
  if (!can(actor, "attendance.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(sessionId) || !(await repo.findSessionInEvent(eventId, sessionId))) throw notFound();
  const p = manualSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);

  return db().transaction(async (tx) => {
    const existing = await repo.findRecord(sessionId, p.data.userId, tx);
    if (existing) {
      const updated = await repo.updateRecord(existing.id, p.data.status, p.data.note, actor.userId, clock.now(), tx);
      await repo.insertHistory({ recordId: existing.id, previousStatus: existing.status, newStatus: p.data.status, changedBy: actor.userId, reason: p.data.reason }, tx);
      await recordAudit({ actorUserId: actor.userId, action: "attendance.update", resourceType: "attendance", resourceId: existing.id, eventId, metadata: { from: existing.status, to: p.data.status } }, tx);
      return updated;
    }
    const created = await repo.insertRecord(
      { eventId, sessionId, userId: p.data.userId, status: p.data.status, method: "manual", note: p.data.note, recordedBy: actor.userId },
      tx,
    );
    await repo.insertHistory({ recordId: created.id, previousStatus: null, newStatus: p.data.status, changedBy: actor.userId, reason: p.data.reason }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "attendance.manual", resourceType: "attendance", resourceId: created.id, eventId, metadata: { status: p.data.status } }, tx);
    return created;
  });
}

/** Katılımcı bazlı devam oranı ve asgari eşik altı uyarı raporu (PDF 08 + 20). */
export async function getAttendanceReport(actor: Actor, eventId: string) {
  if (!can(actor, "attendance.manage", { eventId })) throw notFound();
  const [participants, records, totalSessions, minRate] = await Promise.all([
    repo.listEventParticipants(eventId),
    repo.listEventRecords(eventId),
    repo.countEventSessions(eventId),
    getSetting(eventId, "attendance.min_rate"),
  ]);

  const byUser = new Map<string, typeof records>();
  for (const r of records) {
    const arr = byUser.get(r.userId) ?? [];
    arr.push(r);
    byUser.set(r.userId, arr);
  }

  const rows = participants.map((p) => {
    const recs = byUser.get(p.userId) ?? [];
    const calc = computeAttendanceRate({ totalSessions, statuses: recs.map((r) => r.status) });
    const rate = calc.rate ?? 100;
    return {
      userId: p.userId,
      fullName: p.fullName,
      email: p.email,
      attended: calc.attended,
      excused: calc.excused,
      totalSessions: calc.effectiveTotal,
      rate,
      belowThreshold: calc.rate !== null && calc.rate < minRate,
    };
  });

  return { minRate, totalSessions, rows };
}

/** Oturum × Katılımcı yoklama matrisi + son değişiklik geçmişi (PDF 08). */
export async function getAttendanceMatrixAndHistory(actor: Actor, eventId: string) {
  if (!can(actor, "attendance.manage", { eventId })) throw notFound();
  const [records, rawHistory] = await Promise.all([
    repo.listEventRecords(eventId),
    repo.listEventAttendanceHistory(eventId, 40),
  ]);

  const statusMap: Record<string, string> = {};
  for (const r of records) statusMap[`${r.userId}:${r.sessionId}`] = r.status;

  const userIds = [...new Set(rawHistory.flatMap((h) => [h.participantId, h.history.changedBy]))];
  const userRows = userIds.length > 0 ? await db().select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, userIds)) : [];
  const nameById = new Map(userRows.map((u) => [u.id, u.fullName]));

  return {
    statusMap,
    history: rawHistory.map((h) => ({
      id: h.history.id,
      sessionTitle: h.sessionTitle,
      participantName: nameById.get(h.participantId) ?? "Katılımcı",
      changedByName: nameById.get(h.history.changedBy) ?? "Yetkili",
      previousStatus: h.history.previousStatus,
      newStatus: h.history.newStatus,
      reason: h.history.reason,
      changedAt: h.history.changedAt,
    })),
  };
}

/** Eşik altındaki katılımcılara uygulama içi devam riski uyarısı gönderir (günde en fazla 1 kez, tekil). */
export async function notifyLowAttendanceParticipants(actor: Actor, eventId: string, clock: Clock = systemClock) {
  if (!can(actor, "attendance.manage", { eventId })) throw notFound();
  const [report, evList] = await Promise.all([getAttendanceReport(actor, eventId), getEventsByIds([eventId])]);
  const ev = evList[0];
  if (!ev) throw notFound();
  const atRisk = report.rows.filter((r) => r.belowThreshold);
  if (atRisk.length === 0) return { notified: 0, totalAtRisk: 0 };

  const dayKey = clock.now().toISOString().slice(0, 10);
  let notified = 0;
  await db().transaction(async (tx) => {
    for (const r of atRisk) {
      const inserted = await tx
        .insert(inAppNotifications)
        .values({
          userId: r.userId,
          eventId,
          kind: "reminder",
          sourceId: `attendance-risk:${eventId}:${dayKey}`,
          title: `Devam oranı uyarısı — ${ev.name}`,
          body: `Mevcut devam oranın %${r.rate} (${r.attended}/${r.totalSessions}). Sertifika alabilmek için asgari eşik %${report.minRate}'tir.`,
          link: `/panel/etkinlik/${ev.slug}/yoklama`,
        })
        .onConflictDoNothing()
        .returning();
      if (inserted.length > 0) notified++;
    }
    await recordAudit({ actorUserId: actor.userId, action: "attendance.notify_risk", resourceType: "event", resourceId: eventId, eventId, metadata: { notified, totalAtRisk: atRisk.length } }, tx);
  });
  return { notified, totalAtRisk: atRisk.length };
}

/** Katılımcının kendi devam oranı özeti (Katılımcı Portalı için). */
export async function getMyAttendanceSummary(actor: Actor, eventId: string) {
  if (!can(actor, "attendance.checkin", { eventId })) return null;
  const [records, totalSessions, minRate] = await Promise.all([
    repo.listEventRecords(eventId),
    repo.countEventSessions(eventId),
    getSetting(eventId, "attendance.min_rate"),
  ]);
  const mine = records.filter((r) => r.userId === actor.userId);
  const calc = computeAttendanceRate({ totalSessions, statuses: mine.map((r) => r.status) });
  return {
    attended: calc.attended,
    excused: calc.excused,
    totalSessions: calc.effectiveTotal,
    rate: calc.rate,
    minRate,
    belowThreshold: calc.rate !== null && calc.rate < minRate,
  };
}
