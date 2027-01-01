import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { localDate } from "@/lib/zod-date";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { eventMemberships, users } from "../identity/schema";
import { listAllPayroll } from "../payroll/service";
import { teams } from "../teams/schema";
import { budgetExpenses, budgetLines, CONTRIBUTION_KINDS, CONTRIBUTION_STATUSES, inventoryItems, LINE_TYPES, sponsorContributions, equipmentLoans, meals, organizerTasks, TASK_STATUSES } from "./schema";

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
  await assertNotArchived(eventId);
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
  await assertNotArchived(eventId);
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
  await assertNotArchived(eventId);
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
  await assertNotArchived(eventId);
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

// ---------------------------------------------------------------- görev dağılımı, ekipman teslimi, ikram planı (PDF 18)
const taskSchema = z.object({
  title: z.string().trim().min(2, "Görev en az 2 karakter olmalı.").max(200),
  assigneeId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  dueAt: z.union([z.literal(""), localDate]).transform((v) => v || null),
}).strict();

const mealSchema = z.object({
  servedAt: localDate,
  title: z.string().trim().min(2, "Öğün adı en az 2 karakter olmalı.").max(100),
  menu: z.string().trim().max(500).transform((v) => v || null),
  headcount: z.coerce.number().int().min(0).max(10000),
}).strict();

async function assertPlanner(actor: Actor, eventId: string) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
}

/** Görev atanabilecek kişiler: etkinliğin organizatörleri. */
export async function listOrganizers(actor: Actor, eventId: string) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  return db().select({ id: users.id, name: users.fullName }).from(eventMemberships).innerJoin(users, eq(eventMemberships.userId, users.id))
    .where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "organizer"))).orderBy(users.fullName);
}

export async function addOrganizerTask(actor: Actor, eventId: string, input: unknown) {
  await assertPlanner(actor, eventId);
  const p = taskSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  if (p.data.assigneeId && !(await listOrganizers(actor, eventId)).some((o) => o.id === p.data.assigneeId)) throw validationError("Görev yalnızca bu etkinliğin organizatörüne atanabilir.");
  const [row] = await db().insert(organizerTasks).values({ eventId, ...p.data }).returning();
  return row!;
}

export async function setOrganizerTaskStatus(actor: Actor, eventId: string, taskId: string, status: string) {
  await assertPlanner(actor, eventId);
  const s = z.enum(TASK_STATUSES).safeParse(status);
  if (!s.success || !isUuid(taskId)) throw validationError("Geçersiz görev durumu.");
  const [row] = await db().update(organizerTasks).set({ status: s.data }).where(and(eq(organizerTasks.id, taskId), eq(organizerTasks.eventId, eventId))).returning();
  if (!row) throw notFound();
  return row;
}

/** Envanterden takıma teslim; kalan adet yetmiyorsa reddedilir (satır kilidiyle, eş zamanlı teslimde de). */
export async function loanEquipment(actor: Actor, eventId: string, input: { itemId: string; teamId: string; quantity: unknown }) {
  await assertPlanner(actor, eventId);
  const quantity = z.coerce.number().int().min(1, "Adet en az 1 olmalı.").safeParse(input.quantity);
  if (!quantity.success) throw validationError(quantity.error.issues[0]!.message);
  if (!isUuid(input.itemId) || !isUuid(input.teamId)) throw notFound();
  return db().transaction(async (tx) => {
    const [item] = await tx.select().from(inventoryItems).where(and(eq(inventoryItems.id, input.itemId), eq(inventoryItems.eventId, eventId))).for("update");
    const [team] = await tx.select({ id: teams.id }).from(teams).where(and(eq(teams.id, input.teamId), eq(teams.eventId, eventId)));
    if (!item || !team) throw notFound();
    const open = await tx.select({ q: equipmentLoans.quantity }).from(equipmentLoans).where(and(eq(equipmentLoans.itemId, item.id), isNull(equipmentLoans.returnedAt)));
    const free = item.quantity - open.reduce((sum, l) => sum + l.q, 0);
    if (quantity.data > free) throw validationError(`Yeterli stok yok (boşta ${free} adet).`);
    const [row] = await tx.insert(equipmentLoans).values({ eventId, itemId: item.id, teamId: team.id, quantity: quantity.data }).returning();
    await recordAudit({ actorUserId: actor.userId, action: "budget.equipment_loan", resourceType: "equipment_loan", resourceId: row!.id, eventId }, tx);
    return row!;
  });
}

export async function returnEquipment(actor: Actor, eventId: string, loanId: string) {
  await assertPlanner(actor, eventId);
  if (!isUuid(loanId)) throw notFound();
  const [row] = await db().update(equipmentLoans).set({ returnedAt: new Date() })
    .where(and(eq(equipmentLoans.id, loanId), eq(equipmentLoans.eventId, eventId), isNull(equipmentLoans.returnedAt))).returning();
  if (!row) throw notFound();
  await recordAudit({ actorUserId: actor.userId, action: "budget.equipment_return", resourceType: "equipment_loan", resourceId: row.id, eventId });
  return row;
}

export async function addMeal(actor: Actor, eventId: string, input: unknown) {
  await assertPlanner(actor, eventId);
  const p = mealSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const [row] = await db().insert(meals).values({ eventId, ...p.data }).returning();
  return row!;
}

export async function getOperationsPlan(actor: Actor, eventId: string) {
  if (!can(actor, "budget.manage", { eventId })) throw notFound();
  const [tasks, loans, mealRows, teamRows] = await Promise.all([
    db().select({ task: organizerTasks, assignee: users.fullName }).from(organizerTasks).leftJoin(users, eq(organizerTasks.assigneeId, users.id))
      .where(eq(organizerTasks.eventId, eventId)).orderBy(organizerTasks.createdAt),
    db().select({ loan: equipmentLoans, itemName: inventoryItems.name, teamName: teams.name }).from(equipmentLoans)
      .innerJoin(inventoryItems, eq(equipmentLoans.itemId, inventoryItems.id)).innerJoin(teams, eq(equipmentLoans.teamId, teams.id))
      .where(eq(equipmentLoans.eventId, eventId)).orderBy(desc(equipmentLoans.loanedAt)),
    db().select().from(meals).where(eq(meals.eventId, eventId)).orderBy(meals.servedAt),
    db().select({ id: teams.id, name: teams.name }).from(teams).where(eq(teams.eventId, eventId)).orderBy(teams.name),
  ]);
  return { tasks, loans, meals: mealRows, teams: teamRows };
}
