import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { eventMemberships } from "../identity/schema";
import { listAllPayroll } from "../payroll/service";
import { budgetExpenses, budgetLines, CONTRIBUTION_KINDS, CONTRIBUTION_STATUSES, inventoryItems, LINE_TYPES, sponsorContributions } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const sponsorSchema = z.object({
  sponsorName: z.string().trim().min(2).max(120),
  kind: z.enum(CONTRIBUTION_KINDS),
  amountKurus: z.coerce.number().int().min(0),
  description: z.string().trim().max(500).optional(),
  status: z.enum(CONTRIBUTION_STATUSES).default("promised"),
}).strict();

const lineSchema = z.object({
  category: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(120),
  type: z.enum(LINE_TYPES),
  plannedKurus: z.coerce.number().int().min(0),
}).strict();

const expenseSchema = z.object({
  lineId: z.uuid().nullable().optional().default(null),
  amountKurus: z.coerce.number().int().positive("Gider tutarı sıfırdan büyük olmalı."),
  description: z.string().trim().min(2).max(300),
}).strict();

const inventorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  quantity: z.coerce.number().int().min(0),
  unitCostKurus: z.coerce.number().int().min(0),
  owner: z.string().trim().min(2).max(100),
}).strict();

export async function addSponsorContribution(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = sponsorSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const [row] = await db()
    .insert(sponsorContributions)
    .values({ eventId, ...p.data, receivedAt: p.data.status === "received" ? new Date() : null })
    .returning();
  return row!;
}

export async function updateSponsorStatus(
  actor: Actor,
  eventId: string,
  sponsorId: string,
  status: string,
) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  if (!isUuid(sponsorId)) throw notFound();
  const sp = z.enum(CONTRIBUTION_STATUSES).safeParse(status);
  if (!sp.success) throw validationError("Geçersiz sponsor durumu.");
  return db().transaction(async (tx) => {
    const [row] = await tx
      .update(sponsorContributions)
      .set({ status: sp.data, receivedAt: sp.data === "received" ? new Date() : null })
      .where(and(eq(sponsorContributions.id, sponsorId), eq(sponsorContributions.eventId, eventId)))
      .returning();
    if (!row) throw notFound();
    await recordAudit({
      actorUserId: actor.userId,
      action: "budget.sponsor_status",
      resourceType: "sponsor_contribution",
      resourceId: row.id,
      eventId,
      metadata: { status: sp.data },
    }, tx);
    return row;
  });
}

export async function addBudgetLine(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = lineSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const [row] = await db().insert(budgetLines).values({ eventId, ...p.data }).returning();
  return row!;
}

export async function recordExpense(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = expenseSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const [row] = await tx.insert(budgetExpenses).values({ eventId, ...p.data, createdBy: actor.userId }).returning();
    await recordAudit({ actorUserId: actor.userId, action: "budget.expense_add", resourceType: "budget_expense", resourceId: row!.id, eventId }, tx);
    return row!;
  });
}

/** Gider kaydı silinmez; gerekçeyle `isVoid=true` işaretlenir ve denetlenir (PDF 17). */
export async function voidExpense(actor: Actor, eventId: string, expenseId: string, reason: string) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  if (!isUuid(expenseId)) throw notFound();
  const trimmed = reason.trim();
  if (trimmed.length < 5) throw validationError("İptal gerekçesi en az 5 karakter olmalı.");
  return db().transaction(async (tx) => {
    const [row] = await tx
      .update(budgetExpenses)
      .set({ isVoid: true, voidReason: trimmed })
      .where(and(eq(budgetExpenses.id, expenseId), eq(budgetExpenses.eventId, eventId)))
      .returning();
    if (!row) throw notFound();
    await recordAudit({ actorUserId: actor.userId, action: "budget.expense_void", resourceType: "budget_expense", resourceId: row.id, eventId }, tx);
    return row;
  });
}

export async function addInventoryItem(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  const p = inventorySchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const [row] = await db().insert(inventoryItems).values({ eventId, ...p.data }).returning();
  return row!;
}

const inventoryUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(0, "Adet negatif olamaz."),
  owner: z.string().trim().min(2, "Sorumlu adı en az 2 karakter olmalı.").max(100),
}).strict();

export async function updateInventoryItem(actor: Actor, eventId: string, itemId: string, input: unknown) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  if (!isUuid(itemId)) throw notFound();
  const p = inventoryUpdateSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const [row] = await tx
      .update(inventoryItems)
      .set({ quantity: p.data.quantity, owner: p.data.owner })
      .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.eventId, eventId)))
      .returning();
    if (!row) throw notFound();
    await recordAudit({
      actorUserId: actor.userId,
      action: "budget.inventory_update",
      resourceType: "inventory_item",
      resourceId: row.id,
      eventId,
      metadata: { quantity: p.data.quantity },
    }, tx);
    return row;
  });
}

/** Etkinlik maliyet raporu: sponsor gelirleri + giderler + payroll'dan okunan eğitmen maliyeti + katılımcı başı maliyet. */
export async function getBudgetReport(actor: Actor, eventId: string) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  const [sponsors, lines, expenses, inventory, payroll, participants] = await Promise.all([
    db().select().from(sponsorContributions).where(eq(sponsorContributions.eventId, eventId)),
    db().select().from(budgetLines).where(eq(budgetLines.eventId, eventId)),
    db().select().from(budgetExpenses).where(eq(budgetExpenses.eventId, eventId)),
    db().select().from(inventoryItems).where(eq(inventoryItems.eventId, eventId)),
    listAllPayroll(actor, eventId),
    db().select({ id: eventMemberships.userId }).from(eventMemberships).where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "participant"))),
  ]);

  const sponsorIncomeKurus = sponsors.filter((s) => s.status === "received" && s.kind === "cash").reduce((s, r) => s + r.amountKurus, 0);
  const directExpenseKurus = expenses.filter((e) => !e.isVoid).reduce((s, r) => s + r.amountKurus, 0);
  const payrollExpenseKurus = Math.round(payroll.totalCost * 100);
  const totalExpenseKurus = directExpenseKurus + payrollExpenseKurus;
  const inventoryValueKurus = inventory.reduce((s, i) => s + i.quantity * i.unitCostKurus, 0);
  const participantCount = participants.length;
  const costPerParticipantKurus = participantCount > 0 ? Math.round(totalExpenseKurus / participantCount) : 0;

  return {
    sponsorIncomeKurus,
    directExpenseKurus,
    payrollExpenseKurus,
    totalExpenseKurus,
    netKurus: sponsorIncomeKurus - totalExpenseKurus,
    inventoryValueKurus,
    participantCount,
    costPerParticipantKurus,
    sponsors,
    lines,
    expenses,
    inventory,
  };
}
