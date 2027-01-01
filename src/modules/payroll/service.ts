import "server-only";
import { z } from "zod";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getSetting } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { INSTRUCTOR_ROLES } from "../training/schema";
import * as repo from "./repo";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const rateSchema = z.object({
  userId: z.uuid("Kullanıcı seçin."),
  hourlyRate: z.coerce.number().min(0, "Ücret negatif olamaz.").max(100000),
}).strict();

const entrySchema = z.object({
  sessionId: z.uuid("Oturum seçin."),
  userId: z.uuid("Eğitmen seçin."),
  role: z.enum(INSTRUCTOR_ROLES, "Rol seçin."),
  actualMinutes: z.coerce.number().int().min(0).max(1440),
}).strict();

const adjustmentSchema = z.object({
  deltaMinutes: z.coerce.number().int().min(-1440).max(1440).refine((n) => n !== 0, "Düzeltme süresi sıfır olamaz."),
  reason: z.string().trim().min(5, "Düzeltme gerekçesi en az 5 karakter olmalı.").max(500),
}).strict();

const paySchema = z.object({
  paymentRef: z.string().trim().max(120).transform((v) => v || null).optional().default(null),
}).strict();

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function setUserHourlyRate(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "payroll.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = rateSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const row = await repo.upsertUserRate({ eventId, userId: p.data.userId, hourlyRate: p.data.hourlyRate.toFixed(2), updatedBy: actor.userId }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "payroll.rate_set", resourceType: "payroll_rate", resourceId: row.id, eventId, metadata: { userId: p.data.userId, hourlyRate: p.data.hourlyRate } }, tx);
    return row;
  });
}

/**
 * Hakediş oluşturur veya henüz onaylanmamış ('pending') hakedişi günceller.
 * Kabul 16: 'approved' veya 'paid' durumundaki hakediş doğrudan değiştirilemez.
 */
export async function upsertPayrollEntry(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "payroll.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = entrySchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const session = await repo.findSession(eventId, p.data.sessionId);
  if (!session) throw notFound("Eğitim oturumu bulunamadı.");

  const customRate = await repo.findUserRate(eventId, p.data.userId);
  const defaultRate = await getSetting(eventId, p.data.role === "assistant_instructor" ? "payroll.assistant_hourly_rate" : "payroll.default_hourly_rate");
  const hourlyRate = customRate ? Number(customRate.hourlyRate) : defaultRate;
  const grossAmount = round2((p.data.actualMinutes / 60) * hourlyRate);

  return db().transaction(async (tx) => {
    const existing = await repo.findEntryBySessionUser(session.id, p.data.userId, tx);
    if (existing) {
      if (existing.status !== "pending") {
        throw conflict("Onaylı veya ödenmiş hakediş doğrudan değiştirilemez; düzeltme kaydı oluşturun.");
      }
      const updated = await repo.updatePendingEntry(
        existing.id,
        { role: p.data.role, actualMinutes: p.data.actualMinutes, hourlyRate: hourlyRate.toFixed(2), grossAmount: grossAmount.toFixed(2) },
        tx,
      );
      if (!updated) throw conflict("Onaylı veya ödenmiş hakediş doğrudan değiştirilemez.");
      await recordAudit({ actorUserId: actor.userId, action: "payroll.entry_update", resourceType: "payroll_entry", resourceId: existing.id, eventId, metadata: { actualMinutes: p.data.actualMinutes } }, tx);
      return updated;
    }
    const created = await repo.insertEntry(
      {
        eventId,
        sessionId: session.id,
        userId: p.data.userId,
        role: p.data.role,
        plannedMinutes: session.plannedMinutes,
        actualMinutes: p.data.actualMinutes,
        hourlyRate: hourlyRate.toFixed(2),
        grossAmount: grossAmount.toFixed(2),
        status: "pending",
      },
      tx,
    );
    await recordAudit({ actorUserId: actor.userId, action: "payroll.entry_create", resourceType: "payroll_entry", resourceId: created.id, eventId, metadata: { grossAmount } }, tx);
    return created;
  });
}

export async function approvePayrollEntry(actor: Actor, eventId: string, entryId: string, clock: Clock = systemClock) {
  if (!can(actor, "payroll.manage", { eventId })) throw notFound();
  if (!isUuid(entryId)) throw notFound();
  return db().transaction(async (tx) => {
    const entry = await repo.findEntry(eventId, entryId, tx);
    if (!entry) throw notFound();
    if (entry.status !== "pending") throw conflict("Bu hakediş zaten onaylanmış.");
    const updated = await repo.approveEntry(entry.id, actor.userId, clock.now(), tx);
    if (!updated) throw conflict("Bu hakediş zaten onaylanmış.");
    await recordAudit({ actorUserId: actor.userId, action: "payroll.approve", resourceType: "payroll_entry", resourceId: entry.id, eventId }, tx);
    return updated;
  });
}

export async function markPayrollPaid(actor: Actor, eventId: string, entryId: string, input: unknown = {}, clock: Clock = systemClock) {
  if (!can(actor, "payroll.manage", { eventId })) throw notFound();
  if (!isUuid(entryId)) throw notFound();
  const p = paySchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const entry = await repo.findEntry(eventId, entryId, tx);
    if (!entry) throw notFound();
    if (entry.status !== "approved") throw conflict("Yalnızca onaylı hakedişler ödendi olarak işaretlenebilir.");
    const updated = await repo.markPaid(entry.id, p.data.paymentRef, clock.now(), tx);
    if (!updated) throw conflict("Hakediş durumu güncellenemedi.");
    await recordAudit({ actorUserId: actor.userId, action: "payroll.pay", resourceType: "payroll_entry", resourceId: entry.id, eventId }, tx);
    return updated;
  });
}

/**
 * Onaylı/ödenmiş hakedişe denetimli süre/tutar düzeltme kaydı ekler (kabul 16, 17).
 * Asıl hakediş satırı değişmez; düzeltme ayrı tabloda ve audit_log'da saklanır.
 */
export async function addPayrollAdjustment(actor: Actor, eventId: string, entryId: string, input: unknown) {
  if (!can(actor, "payroll.manage", { eventId })) throw notFound();
  if (!isUuid(entryId)) throw notFound();
  const p = adjustmentSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);

  return db().transaction(async (tx) => {
    const entry = await repo.findEntry(eventId, entryId, tx);
    if (!entry) throw notFound();
    if (entry.status === "pending") throw validationError("Onaylanmamış hakediş doğrudan güncellenebilir; düzeltme kaydı onaylı kayıtlar içindir.");
    const deltaAmount = round2((p.data.deltaMinutes / 60) * Number(entry.hourlyRate));
    const adj = await repo.insertAdjustment(
      {
        entryId: entry.id,
        eventId,
        deltaMinutes: p.data.deltaMinutes,
        deltaAmount: deltaAmount.toFixed(2),
        reason: p.data.reason,
        createdBy: actor.userId,
      },
      tx,
    );
    await recordAudit(
      {
        actorUserId: actor.userId,
        action: "payroll.adjust",
        resourceType: "payroll_entry",
        resourceId: entry.id,
        eventId,
        metadata: { adjustmentId: adj.id, deltaMinutes: p.data.deltaMinutes, deltaAmount, reason: p.data.reason },
      },
      tx,
    );
    return adj;
  });
}

async function attachAdjustments(rows: Awaited<ReturnType<typeof repo.listEntriesWithMeta>>) {
  const adjs = await repo.listAdjustmentsForEntries(rows.map((r) => r.entry.id));
  return rows.map((r) => {
    const entryAdjs = adjs.filter((a) => a.entryId === r.entry.id);
    const adjTotal = round2(entryAdjs.reduce((s, a) => s + Number(a.deltaAmount), 0));
    const netAmount = round2(Number(r.entry.grossAmount) + adjTotal);
    return { ...r, adjustments: entryAdjs, adjustmentTotal: adjTotal, netAmount };
  });
}

/** Kabul 18: Eğitmen yalnızca KENDİ hakedişlerini görebilir. */
export async function listMyPayroll(actor: Actor, eventId: string) {
  if (!can(actor, "payroll.view_own", { eventId })) throw notFound();
  const rows = await repo.listEntriesWithMeta(eventId, actor.userId);
  return attachAdjustments(rows);
}

/** Kabul 18: Tekil hakediş okuma — organizatör tümünü, eğitmen yalnız kendininkini okur; başkasınınki = 404. */
export async function getPayrollEntry(actor: Actor, eventId: string, entryId: string) {
  if (!isUuid(entryId)) throw notFound();
  const entry = await repo.findEntry(eventId, entryId);
  if (!entry) throw notFound();
  const isManager = can(actor, "payroll.manage", { eventId });
  const isOwner = entry.userId === actor.userId && can(actor, "payroll.view_own", { eventId });
  if (!isManager && !isOwner) throw notFound();
  const adjs = await repo.listAdjustmentsForEntries([entry.id]);
  const adjTotal = round2(adjs.reduce((s, a) => s + Number(a.deltaAmount), 0));
  return { entry, adjustments: adjs, netAmount: round2(Number(entry.grossAmount) + adjTotal) };
}

/** Organizatör hakediş ve maliyet raporu. */
export async function listAllPayroll(actor: Actor, eventId: string) {
  if (!can(actor, "payroll.manage", { eventId })) throw notFound();
  const items = await attachAdjustments(await repo.listEntriesWithMeta(eventId));
  const totalCost = round2(items.reduce((s, i) => s + i.netAmount, 0));
  const totalPaid = round2(items.filter((i) => i.entry.status === "paid").reduce((s, i) => s + i.netAmount, 0));
  return { items, totalCost, totalPaid };
}
