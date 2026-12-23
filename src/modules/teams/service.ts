import "server-only";
import { isImageUrl } from "@/lib/image-url";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getSetting } from "../events/service";
import { storeUpload } from "../files/service";
import { can, type Actor } from "../identity/authorization";
import { users } from "../identity/schema";
import { formBalancedTeams } from "./algorithm";
import * as repo from "./repo";
import { teamFormationRuns, teams } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const reasonSchema = z.string().trim().min(5, "Gerekçe en az 5 karakter olmalı.").max(500);

/**
 * Her istekte canlı DB sorgusuyla aktif takım üyeliği kontrolü (kabul 12).
 * Oturumda önbelleğe alınmaz: ayrılan üyenin takım yetkisi anında düşer.
 */
export async function isActiveTeamMember(userId: string, teamId: string): Promise<boolean> {
  if (!isUuid(teamId)) return false;
  return !!(await repo.findActiveMembershipInTeam(teamId, userId));
}

export async function getMyActiveTeam(actor: Actor, eventId: string) {
  if (!can(actor, "team.access", { eventId })) throw notFound();
  const mem = await repo.findActiveMembership(eventId, actor.userId);
  if (!mem) return null;
  const team = await repo.findTeam(eventId, mem.teamId);
  if (!team) return null;
  const allActive = await repo.listActiveMembersForEvent(eventId);
  const members = allActive.filter((m) => m.member.teamId === team.id);
  return { team, members };
}

export async function listEventTeams(actor: Actor, eventId: string) {
  if (!can(actor, "team.access", { eventId })) throw notFound();
  const [teamRows, activeMembers] = await Promise.all([repo.listEventTeams(eventId), repo.listActiveMembersForEvent(eventId)]);
  return teamRows.map((t) => ({
    ...t,
    members: activeMembers.filter((m) => m.member.teamId === t.id).map((m) => ({
      userId: m.member.userId,
      roleInTeam: m.member.roleInTeam,
      fullName: m.fullName,
      email: m.email,
    })),
  }));
}

export async function listFormationRuns(actor: Actor, eventId: string) {
  if (!can(actor, "team.manage", { eventId })) throw notFound();
  return repo.listRuns(eventId);
}

/** Takım değişiklik geçmişi (oluşturma, taşıma, çıkarma — gerekçe ve işlemi yapanla birlikte). */
export async function listTeamChanges(actor: Actor, eventId: string) {
  if (!can(actor, "team.manage", { eventId })) throw notFound();
  const [changes, teamRows] = await Promise.all([repo.listChanges(eventId), repo.listEventTeams(eventId)]);
  const userIds = [
    ...new Set(
      changes.flatMap((c) => [c.userId, c.byUser].filter((id): id is string => typeof id === "string" && id.length > 0)),
    ),
  ];
  const userRows = userIds.length > 0 ? await db().select({ id: users.id, fullName: users.fullName }).from(users).where(inArray(users.id, userIds)) : [];
  const userName = new Map(userRows.map((u) => [u.id, u.fullName]));
  const teamName = new Map(teamRows.map((t) => [t.id, t.name]));

  return changes.map((c) => ({
    id: c.id,
    type: c.type,
    userName: c.userId ? (userName.get(c.userId) ?? "—") : null,
    fromTeamName: c.fromTeamId ? (teamName.get(c.fromTeamId) ?? "—") : null,
    toTeamName: c.toTeamId ? (teamName.get(c.toTeamId) ?? "—") : null,
    reason: c.reason,
    byUserName: c.byUser ? (userName.get(c.byUser) ?? "Sistem") : "Sistem",
    at: c.at,
  }));
}

/**
 * Dengeli + tohumlu takım dağıtımı ön izlemesi üretir (PDF 10, kabul 10).
 * Yetersiz tasarımcı/programcı varsa hata fırlatır ve hiçbir satır yazmaz.
 */
export async function previewTeamFormation(actor: Actor, eventId: string, opts: { seed?: number } = {}) {
  if (!can(actor, "team.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const [size, minDesigners, minProgrammers, participants] = await Promise.all([
    getSetting(eventId, "teams.size"),
    getSetting(eventId, "teams.min_designers"),
    getSetting(eventId, "teams.min_programmers"),
    repo.listParticipantsWithCategory(eventId),
  ]);
  const seed = opts.seed ?? Math.floor(Math.random() * 2_000_000_000) + 1;
  const res = formBalancedTeams({ members: participants, size, minDesigners, minProgrammers, seed });
  if (!res.ok) throw validationError(res.error);

  return db().transaction(async (tx) => {
    const run = await repo.insertRun(
      {
        eventId,
        seed,
        params: { size, minDesigners, minProgrammers },
        status: "draft",
        result: res.teams.map((t) => ({ name: t.name, members: t.members })),
        createdBy: actor.userId,
      },
      tx,
    );
    await recordAudit({ actorUserId: actor.userId, action: "teams.preview", resourceType: "team_run", resourceId: run.id, eventId, metadata: { seed, teamCount: res.teams.length } }, tx);
    return run;
  });
}

/** Taslak takım dağıtımını uygular (kilitli; eski aktif üyelikler geçmişte korunarak kapatılır). */
export async function applyTeamFormation(actor: Actor, eventId: string, runId: string, clock: Clock = systemClock) {
  if (!can(actor, "team.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(runId)) throw notFound();
  const now = clock.now();

  return db().transaction(async (tx) => {
    await repo.lockEventTeams(eventId, tx);
    const run = await repo.findRun(eventId, runId, tx);
    if (!run) throw notFound();
    if (run.status !== "draft") throw conflict("Bu takım dağıtımı zaten uygulanmış veya iptal edilmiş.");

    // Önceki uygulanmış dağıtımı ve aktif üyelikleri geçmişi koruyarak kapat
    await tx.update(teamFormationRuns).set({ status: "discarded" }).where(and(eq(teamFormationRuns.eventId, eventId), eq(teamFormationRuns.status, "applied")));
    await repo.closeAllActiveMembers(eventId, now, "Yeniden dağıtım", tx);

    const createdTeams = [];
    for (const preview of run.result) {
      const uniqueName = `${preview.name}`;
      const existing = (await repo.listEventTeams(eventId, tx)).find((t) => t.name === uniqueName);
      const team = existing ?? (await repo.insertTeam({ eventId, name: uniqueName, runId: run.id }, tx));
      createdTeams.push(team);
      for (const m of preview.members) {
        await repo.insertMember({ teamId: team.id, eventId, userId: m.userId, roleInTeam: m.category, joinedAt: now }, tx);
      }
    }

    await tx.update(teamFormationRuns).set({ status: "applied", appliedAt: now }).where(eq(teamFormationRuns.id, run.id));
    await repo.insertChange({ eventId, type: "created", reason: `Tur ${run.id} uygulandı`, byUser: actor.userId, at: now }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "teams.apply", resourceType: "team_run", resourceId: run.id, eventId, metadata: { teamCount: createdTeams.length } }, tx);
    return createdTeams;
  });
}

/** Gerekçeli manuel üye taşıma (geçmiş korunur). */
export async function moveTeamMember(actor: Actor, eventId: string, input: { userId: string; toTeamId: string; reason: string }, clock: Clock = systemClock) {
  if (!can(actor, "team.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(input.userId) || !isUuid(input.toTeamId)) throw notFound();
  const rp = reasonSchema.safeParse(input.reason);
  if (!rp.success) throw validationError(rp.error.issues[0]!.message);

  const now = clock.now();
  return db().transaction(async (tx) => {
    await repo.lockEventTeams(eventId, tx);
    const target = await repo.findTeam(eventId, input.toTeamId, tx);
    if (!target) throw notFound("Hedef takım bulunamadı.");
    const current = await repo.findActiveMembership(eventId, input.userId, tx);
    if (!current) throw notFound("Kullanıcı aktif bir takımda değil.");
    if (current.teamId === target.id) throw conflict("Kullanıcı zaten bu takımda.");

    await repo.closeMember(current.id, now, rp.data, tx);
    const moved = await repo.insertMember({ teamId: target.id, eventId, userId: input.userId, roleInTeam: current.roleInTeam, joinedAt: now }, tx);
    await repo.insertChange({ eventId, type: "moved", userId: input.userId, fromTeamId: current.teamId, toTeamId: target.id, reason: rp.data, byUser: actor.userId, at: now }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "teams.move", resourceType: "team", resourceId: target.id, eventId, metadata: { userId: input.userId } }, tx);
    return moved;
  });
}

/**
 * Üyeyi takımdan çıkarır (kabul 12).
 * `left_at` hemen dolar → takım içi görev/devlog/teslim yetkileri ANINDA düşer, geçmiş korunur.
 */
export async function removeTeamMember(actor: Actor, eventId: string, input: { userId: string; reason: string }, clock: Clock = systemClock) {
  if (!can(actor, "team.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(input.userId)) throw notFound();
  const rp = reasonSchema.safeParse(input.reason);
  if (!rp.success) throw validationError(rp.error.issues[0]!.message);

  const now = clock.now();
  return db().transaction(async (tx) => {
    await repo.lockEventTeams(eventId, tx);
    const current = await repo.findActiveMembership(eventId, input.userId, tx);
    if (!current) throw notFound("Kullanıcı aktif bir takımda değil.");
    await repo.closeMember(current.id, now, rp.data, tx);
    await repo.insertChange({ eventId, type: "removed", userId: input.userId, fromTeamId: current.teamId, reason: rp.data, byUser: actor.userId, at: now }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "teams.remove", resourceType: "team", resourceId: current.teamId, eventId, metadata: { userId: input.userId } }, tx);
  });
}

export async function renameTeam(actor: Actor, eventId: string, teamId: string, name: string) {
  if (!can(actor, "team.manage", { eventId }) && !(await isActiveTeamMember(actor.userId, teamId))) throw notFound();
  await assertNotArchived(eventId);
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 60) throw validationError("Takım adı 2–60 karakter olmalı.");
  const [row] = await db().update(teams).set({ name: trimmed }).where(and(eq(teams.id, teamId), eq(teams.eventId, eventId))).returning();
  if (!row) throw notFound();
  return row;
}

/** Herkese açık görsel (takım logosu, oyun kapağı/ekran görüntüsü): aktif takım üyesi veya etkinlik yöneticisi yükleyebilir. */
export async function uploadTeamImage(actor: Actor, eventId: string, data: Buffer, name: string, maxBytes: number) {
  if (!can(actor, "event.manage", { eventId }) && !(await getMyActiveTeam(actor, eventId))) throw notFound();
  await assertNotArchived(eventId);
  const file = await storeUpload(actor, { purpose: "public_image", eventId, data, name, allowed: ["png", "jpeg"], maxBytes });
  return { url: `/api/images/${file.id}` };
}

const profileSchema = z.object({
  logoUrl: z.string().trim().transform((v) => v || null).refine((v) => v === null || isImageUrl(v), "Logo için bir görsel yükleyin."),
  profile: z.string().trim().max(500, "Takım tanıtımı en fazla 500 karakter.").transform((v) => v || null),
}).strict();

/** Takım logosu ve tanıtımı (PDF 10): aktif takım üyesi veya organizatör. */
export async function updateTeamProfile(actor: Actor, eventId: string, teamId: string, input: unknown) {
  if (!can(actor, "team.manage", { eventId }) && !(await isActiveTeamMember(actor.userId, teamId))) throw notFound();
  await assertNotArchived(eventId);
  const p = profileSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const [row] = await db().update(teams).set(p.data).where(and(eq(teams.id, teamId), eq(teams.eventId, eventId))).returning();
  if (!row) throw notFound();
  return row;
}
