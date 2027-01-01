import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { can, type Actor } from "../identity/authorization";
import * as repo from "./repo";
import { assertNotArchived } from "./service";
import { SHOWCASE_KINDS, STAGE_KINDS } from "./schema";
import { showcaseSchema, showcaseUpdateSchema, stagesSchema } from "./validation";

// Kötüye kullanım/DoS sınırı (iş kuralı değil, güvenlik tavanı): bir etkinlikte türü başına en fazla bu kadar vitrin kaydı.
export const MAX_SHOWCASE_PER_KIND = 40;

const firstIssue = (e: { issues: Array<{ message: string }> }) => validationError(e.issues[0]!.message);
const assertManage = (actor: Actor, eventId: string) => { if (!can(actor, "event.manage", { eventId })) throw notFound(); };

// ---------------------------------------------------------------- aşamalar
export type StageView = { kind: (typeof STAGE_KINDS)[number]; startsAt: Date | null; endsAt: Date | null; isVisible: boolean };

async function stageViews(eventId: string): Promise<StageView[]> {
  const stored = new Map((await repo.listStages(eventId)).map((s) => [s.kind, s]));
  return STAGE_KINDS.map((kind) => {
    const s = stored.get(kind);
    return { kind, startsAt: s?.startsAt ?? null, endsAt: s?.endsAt ?? null, isVisible: s?.isVisible ?? true };
  });
}

/** Yönetici görünümü: dört aşama da (kayıt yoksa boş). */
export async function getStages(actor: Actor, eventId: string) {
  assertManage(actor, eventId);
  return stageViews(eventId);
}

/** Herkese açık görünüm: yalnızca görünür ve tarihi olan aşamalar. Çağıran, etkinliğin görüntülenebilir olduğunu doğrulamış olmalı. */
export async function getPublicStages(eventId: string) {
  return (await stageViews(eventId)).filter((s) => s.isVisible && (s.startsAt || s.endsAt));
}

export async function updateStages(actor: Actor, eventId: string, input: unknown) {
  assertManage(actor, eventId);
  await assertNotArchived(eventId);
  const p = stagesSchema.safeParse(input);
  if (!p.success) throw firstIssue(p.error);
  await db().transaction(async (tx) => {
    for (const row of p.data) await repo.upsertStage({ eventId, ...row }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "event.stages_update", resourceType: "event", resourceId: eventId, eventId }, tx);
  });
}

// ---------------------------------------------------------------- vitrin (sponsor, eğitmen, organizatör, SSS)
export async function listShowcase(actor: Actor, eventId: string) {
  assertManage(actor, eventId);
  return repo.listShowcase(eventId);
}

export async function getPublicShowcase(eventId: string) {
  const items = await repo.listShowcase(eventId, true);
  return Object.fromEntries(SHOWCASE_KINDS.map((k) => [k, items.filter((i) => i.kind === k)])) as Record<(typeof SHOWCASE_KINDS)[number], typeof items>;
}

export async function createShowcaseItem(actor: Actor, eventId: string, input: unknown) {
  assertManage(actor, eventId);
  await assertNotArchived(eventId);
  const p = showcaseSchema.safeParse(input);
  if (!p.success) throw firstIssue(p.error);
  if (p.data.kind === "faq" && !p.data.body) throw validationError("Sıkça sorulan soru için yanıt gerekli.");
  return db().transaction(async (tx) => {
    // Aynı etkinlik+tür için eşzamanlı eklemeler sınırı aşmasın: işlem boyunca tutulan danışma kilidi.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`showcase:${eventId}:${p.data.kind}`}, 0))`);
    if ((await repo.countShowcase(eventId, p.data.kind, tx)) >= MAX_SHOWCASE_PER_KIND) throw validationError(`Bu bölümde en fazla ${MAX_SHOWCASE_PER_KIND} kayıt olabilir.`);
    const row = await repo.insertShowcase({ eventId, ...p.data }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "showcase.create", resourceType: "showcase_item", resourceId: row.id, eventId, metadata: { kind: row.kind } }, tx);
    return row;
  });
}

/** Kaydın etkinliği KAYITTAN okunur (istemcinin gönderdiği etkinlik kimliğine güvenilmez): başka etkinliğin kaydı = 404 (IDOR). */
async function loadOwned(actor: Actor, itemId: string) {
  const item = /^[0-9a-f-]{36}$/i.test(itemId) ? await repo.getShowcaseItem(itemId) : undefined;
  if (!item || !can(actor, "event.manage", { eventId: item.eventId })) throw notFound();
  return item;
}

export async function updateShowcaseItem(actor: Actor, itemId: string, input: unknown) {
  const item = await loadOwned(actor, itemId);
  await assertNotArchived(item.eventId);
  const p = showcaseUpdateSchema.safeParse(input);
  if (!p.success) throw firstIssue(p.error);
  if (item.kind === "faq" && !p.data.body) throw validationError("Sıkça sorulan soru için yanıt gerekli.");
  await db().transaction(async (tx) => {
    await repo.updateShowcase(item.id, p.data, tx);
    await recordAudit({ actorUserId: actor.userId, action: "showcase.update", resourceType: "showcase_item", resourceId: item.id, eventId: item.eventId, metadata: { kind: item.kind } }, tx);
  });
  return item.eventId;
}

export async function deleteShowcaseItem(actor: Actor, itemId: string) {
  const item = await loadOwned(actor, itemId);
  await assertNotArchived(item.eventId);
  await db().transaction(async (tx) => {
    await repo.deleteShowcase(item.id, tx);
    await recordAudit({ actorUserId: actor.userId, action: "showcase.delete", resourceType: "showcase_item", resourceId: item.id, eventId: item.eventId, metadata: { kind: item.kind } }, tx);
  });
  return item.eventId;
}
