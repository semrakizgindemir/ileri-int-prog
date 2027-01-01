import "server-only";
import { z } from "zod";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getEventsByIds, getSetting } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { users } from "../identity/schema";
import { isActiveTeamMember } from "../teams/service";
import { teamMembers } from "../teams/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { creativeInputs } from "./schema";
import * as repo from "./repo";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export async function getCreativeConfig(eventId: string) {
  const [conceptCount, colorCount, sentence] = await Promise.all([
    getSetting(eventId, "creative.concept_count"),
    getSetting(eventId, "creative.color_count"),
    getSetting(eventId, "creative.sentence"),
  ]);
  return { conceptCount, colorCount, sentence: sentence === 1 };
}

/** Yarışma başladıysa girdi artık değişmez. Sayfa da aynı kuralı sorar, kapalıysa form yerine gönderileni gösterir. */
export const isCreativeClosed = (event: { startsAt: Date | null }, clock: Clock = systemClock) => !!event.startsAt && clock.now() > event.startsAt;

/** Katılımcı yalnızca KENDİ yaratıcı girdisini okur (takım kurulana dek gizli — PDF 09). */
export async function getMyCreativeInput(actor: Actor, eventId: string) {
  if (!can(actor, "creative.submit", { eventId })) throw notFound();
  return repo.findByUser(eventId, actor.userId);
}

/** Başka bir katılımcının yaratıcı girdisi: yalnızca sahibi veya organizatör okuyabilir (diğer katılımcı → 404). */
export async function getCreativeInputForUser(actor: Actor, eventId: string, targetUserId: string) {
  const isOwner = targetUserId === actor.userId && can(actor, "creative.submit", { eventId });
  const isManager = can(actor, "creative.manage", { eventId });
  if (!isOwner && !isManager) throw notFound();
  return repo.findByUser(eventId, targetUserId);
}

/** Katılımcı yaratıcı girdisi kaydet/güncelle (yarışma başlangıcına kadar düzenlenebilir). */
export async function saveMyCreativeInput(
  actor: Actor,
  eventId: string,
  input: { concepts: unknown; colors: unknown; sentence: unknown },
  clock: Clock = systemClock,
) {
  if (!can(actor, "creative.submit", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const event = (await getEventsByIds([eventId]))[0];
  if (!event) throw notFound();
  if (isCreativeClosed(event, clock)) {
    throw validationError("Yaratıcı girdi gönderim süresi doldu.");
  }

  const cfg = await getCreativeConfig(eventId);
  const schema = z.object({
    concepts: z.array(z.string().trim().min(2, "Kavram en az 2 karakter olmalı.").max(60)).length(cfg.conceptCount, `Tam olarak ${cfg.conceptCount} kavram girmelisin.`),
    colors: z.array(z.string().trim().regex(HEX_RE, "Renk #RRGGBB biçiminde olmalı.")).length(cfg.colorCount, `Tam olarak ${cfg.colorCount} renk seçmelisin.`),
    // Cümle kapalıysa gelen değer yok sayılır ve boş saklanır.
    sentence: cfg.sentence
      ? z.string().trim().min(3, "Cümle en az 3 karakter olmalı.").max(500, "Cümle en fazla 500 karakter olabilir.")
      : z.unknown().transform(() => ""),
  }).strict();

  const p = schema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);

  return db().transaction(async (tx) => {
    const row = await repo.upsert({ eventId, userId: actor.userId, ...p.data }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "creative.save", resourceType: "creative_input", resourceId: row.id, eventId }, tx);
    return row;
  });
}

/** Organizatör için eksik girdi takibi (kimler göndermiş, kimler eksik). */
export async function listCreativeCompletion(actor: Actor, eventId: string) {
  if (!can(actor, "creative.manage", { eventId })) throw notFound();
  const [participants, submittedIds] = await Promise.all([repo.listEventParticipants(eventId), repo.listSubmittedUserIds(eventId)]);
  return participants.map((p) => ({ ...p, submitted: submittedIds.has(p.userId) }));
}

/** Takım kesinleştikten sonra yalnızca aynı takımın aktif üyeleri birbirinin yaratıcı girdisini görebilir (PDF 09). */
export async function listTeamCreativeInputs(actor: Actor, eventId: string, teamId: string) {
  if (!can(actor, "team.access", { eventId })) throw notFound();
  if (!(await isActiveTeamMember(actor.userId, teamId))) throw notFound();
  const members = await db()
    .select({ userId: teamMembers.userId })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.eventId, eventId), isNull(teamMembers.leftAt)));
  const ids = members.map((m) => m.userId);
  if (ids.length === 0) return [];
  const rows = await db()
    .select({ input: creativeInputs, fullName: users.fullName })
    .from(creativeInputs)
    .innerJoin(users, eq(creativeInputs.userId, users.id))
    .where(and(eq(creativeInputs.eventId, eventId), inArray(creativeInputs.userId, ids)));
  return rows.map((r) => ({ ...r.input, fullName: r.fullName }));
}
