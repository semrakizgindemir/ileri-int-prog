import "server-only";
import { z } from "zod";
import { localDate } from "@/lib/zod-date";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getCompetitionEnd, getEventsByIds } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { isActiveTeamMember, listEventTeams } from "../teams/service";
import * as repo from "./repo";
import { SUPPORT_CATEGORIES, TASK_STATUSES } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const themeSchema = z.object({
  theme: z.string().trim().min(2, "Tema en az 2 karakter olmalı.").max(200),
  revealAt: localDate,
}).strict();

const deadlineSchema = z.object({
  submissionDeadline: localDate,
}).strict();

const extendSchema = z.object({
  extendedDeadline: localDate,
  reason: z.string().trim().min(5, "Süre uzatma gerekçesi en az 5 karakter olmalı.").max(300),
}).strict();

const taskSchema = z.object({
  title: z.string().trim().min(1, "Görev başlığı gerekli.").max(120),
  description: z.string().trim().max(1000).transform((v) => v || null).optional().default(null),
  assigneeId: z.uuid().nullable().optional().default(null),
}).strict();

const githubRepoSchema = z
  .string()
  .trim()
  .regex(/^https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/?$/, "Geçerli bir https://github.com/kullanici/depo adresi girin.");

const supportSchema = z.object({
  category: z.enum(SUPPORT_CATEGORIES),
  subject: z.string().trim().min(2).max(120),
  body: z.string().trim().min(5).max(2000),
}).strict();

/**
 * Kabul 11: Yarışma teması `reveal_at` saatinden önce ASLA erken okunamaz.
 * `now < revealAt` iken katılımcı/jüri/eğitmen/anonim için `{ revealed: false, revealAt, theme: null }` döner.
 * Yalnızca `jam.manage` (organizatör) erken görebilir ve bu erişim denetlenir (`jam.theme.peek`).
 */
export async function getVisibleTheme(actor: Actor | null, eventId: string, clock: Clock = systemClock) {
  const row = await repo.findTheme(eventId);
  if (!row) return { configured: false as const, revealed: false as const, revealAt: null, theme: null };

  const now = clock.now();
  if (now >= row.revealAt) {
    return { configured: true as const, revealed: true as const, revealAt: row.revealAt, theme: row.theme };
  }
  if (actor && can(actor, "jam.manage", { eventId })) {
    await recordAudit({ actorUserId: actor.userId, action: "jam.theme.peek", resourceType: "event", resourceId: eventId, eventId });
    return { configured: true as const, revealed: false as const, revealAt: row.revealAt, theme: row.theme };
  }
  return { configured: true as const, revealed: false as const, revealAt: row.revealAt, theme: null };
}

export async function setJamTheme(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "jam.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = themeSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const row = await repo.upsertTheme({ eventId, theme: p.data.theme, revealAt: p.data.revealAt, setBy: actor.userId }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "jam.theme_set", resourceType: "event", resourceId: eventId, eventId, metadata: { revealAt: p.data.revealAt.toISOString() } }, tx);
    return row;
  });
}

/** Etkin teslim son tarihi (varsa uzatılmış tarih, yoksa submission_deadline, yoksa events.endsAt). */
export async function getEffectiveDeadline(eventId: string): Promise<{ submissionDeadline: Date | null; extendedDeadline: Date | null; effectiveDeadline: Date | null; extendedReason: string | null }> {
  const dl = await repo.findDeadline(eventId);
  if (dl) {
    return {
      submissionDeadline: dl.submissionDeadline,
      extendedDeadline: dl.extendedDeadline,
      effectiveDeadline: dl.extendedDeadline ?? dl.submissionDeadline,
      extendedReason: dl.extendedReason,
    };
  }
  // Ayrıca yazılmadıysa teslim yarışmayla biter; etkinliğin bitişi sonuç törenini de kapsar, ondan sonrası geç olur.
  const end = (await getCompetitionEnd(eventId)) ?? (await getEventsByIds([eventId]))[0]?.endsAt ?? null;
  return { submissionDeadline: end, extendedDeadline: null, effectiveDeadline: end, extendedReason: null };
}

export async function setSubmissionDeadline(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "jam.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = deadlineSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return db().transaction(async (tx) => {
    const row = await repo.upsertDeadline({ eventId, submissionDeadline: p.data.submissionDeadline, extendedDeadline: null, extendedBy: null, extendedReason: null }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "jam.deadline_set", resourceType: "event", resourceId: eventId, eventId }, tx);
    return row;
  });
}

export async function extendSubmissionDeadline(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "jam.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = extendSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const current = await getEffectiveDeadline(eventId);
  const base = current.submissionDeadline;
  if (!base) throw validationError("Önce teslim son tarihini belirleyin.");
  if (p.data.extendedDeadline <= (current.effectiveDeadline ?? base)) {
    throw validationError("Uzatılmış son tarih mevcut son tarihten ileri olmalı.");
  }
  return db().transaction(async (tx) => {
    const row = await repo.upsertDeadline(
      { eventId, submissionDeadline: base, extendedDeadline: p.data.extendedDeadline, extendedBy: actor.userId, extendedReason: p.data.reason },
      tx,
    );
    await recordAudit({ actorUserId: actor.userId, action: "jam.deadline_extend", resourceType: "event", resourceId: eventId, eventId, metadata: { extendedTo: p.data.extendedDeadline.toISOString(), reason: p.data.reason } }, tx);
    return row;
  });
}

// ---------------------------------------------------------------- takım çalışma alanı (her istekte aktif üyelik kontrolü — kabul 12)
async function assertActiveTeamAccess(actor: Actor, eventId: string, teamId: string) {
  if (!can(actor, "jam.access", { eventId })) throw notFound();
  if (!(await isActiveTeamMember(actor.userId, teamId))) throw notFound();
}

export async function createTeamTask(actor: Actor, eventId: string, teamId: string, input: unknown) {
  await assertActiveTeamAccess(actor, eventId, teamId);
  await assertNotArchived(eventId);
  const p = taskSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  if (p.data.assigneeId && !(await isActiveTeamMember(p.data.assigneeId, teamId))) {
    throw validationError("Atanan kişi bu takımın aktif üyesi değil.");
  }
  return repo.insertTeamTask({ teamId, ...p.data, createdBy: actor.userId });
}

export async function updateTeamTaskStatus(actor: Actor, eventId: string, teamId: string, taskId: string, status: string) {
  await assertActiveTeamAccess(actor, eventId, teamId);
  await assertNotArchived(eventId);
  if (!isUuid(taskId) || !(TASK_STATUSES as readonly string[]).includes(status)) throw validationError("Geçersiz görev durumu.");
  const row = await repo.updateTeamTaskStatus(teamId, taskId, status);
  if (!row) throw notFound();
  return row;
}

export async function deleteTeamTask(actor: Actor, eventId: string, teamId: string, taskId: string) {
  await assertActiveTeamAccess(actor, eventId, teamId);
  await assertNotArchived(eventId);
  if (!isUuid(taskId)) throw notFound();
  const row = await repo.deleteTeamTask(teamId, taskId);
  if (!row) throw notFound();
  return row;
}

export async function addDevlogEntry(actor: Actor, eventId: string, teamId: string, body: string) {
  await assertActiveTeamAccess(actor, eventId, teamId);
  await assertNotArchived(eventId);
  const trimmed = body.trim();
  if (trimmed.length < 2 || trimmed.length > 2000) throw validationError("Devlog metni 2–2000 karakter olmalı.");
  return repo.insertDevlog({ teamId, authorId: actor.userId, body: trimmed });
}

export async function setTeamGithubRepo(actor: Actor, eventId: string, teamId: string, url: string) {
  await assertActiveTeamAccess(actor, eventId, teamId);
  await assertNotArchived(eventId);
  const p = githubRepoSchema.safeParse(url);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return repo.upsertTeamLink({ teamId, githubRepoUrl: p.data, updatedBy: actor.userId });
}

export async function createSupportRequest(actor: Actor, eventId: string, teamId: string, input: unknown) {
  await assertActiveTeamAccess(actor, eventId, teamId);
  await assertNotArchived(eventId);
  const p = supportSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  return repo.insertSupport({ eventId, teamId, authorId: actor.userId, ...p.data });
}

export async function answerSupportRequest(actor: Actor, eventId: string, requestId: string, answer: string) {
  if (!can(actor, "jam.support", { eventId })) throw notFound();
  if (!isUuid(requestId)) throw notFound();
  const trimmed = answer.trim();
  if (trimmed.length < 2 || trimmed.length > 3000) throw validationError("Yanıt 2–3000 karakter olmalı.");
  const row = await repo.answerSupport(eventId, requestId, trimmed, actor.userId);
  if (!row) throw notFound();
  return row;
}

export async function closeSupportRequest(actor: Actor, eventId: string, requestId: string) {
  if (!can(actor, "jam.support", { eventId })) throw notFound();
  if (!isUuid(requestId)) throw notFound();
  const row = await repo.closeSupport(eventId, requestId);
  if (!row) throw notFound();
  return row;
}

/** Organizatör için tüm takımların canlı ilerleme özeti (GitHub, görev, devlog, oyun teslimi). */
export async function listAllTeamProgress(actor: Actor, eventId: string) {
  if (!can(actor, "jam.manage", { eventId })) throw notFound();
  const teamList = await listEventTeams(actor, eventId);
  const teamIds = teamList.map((t) => t.id);
  const [tasks, devlogStats, links, gameRows] = await Promise.all([
    repo.listTasksByTeamIds(teamIds),
    repo.listDevlogStatsByTeamIds(teamIds),
    repo.listTeamLinksByTeamIds(teamIds),
    repo.listGamesByTeamIds(eventId, teamIds),
  ]);

  const linkMap = new Map(links.map((l) => [l.teamId, l.githubRepoUrl]));
  const devlogMap = new Map(devlogStats.map((d) => [d.teamId, { count: Number(d.count), lastAt: d.lastAt ? new Date(d.lastAt) : null }]));
  const gameMap = new Map(gameRows.map((g) => [g.teamId, g]));

  return teamList.map((t) => {
    const teamTaskRows = tasks.filter((tk) => tk.teamId === t.id);
    const dl = devlogMap.get(t.id);
    const g = gameMap.get(t.id);
    return {
      teamId: t.id,
      teamName: t.name,
      memberCount: t.members.length,
      githubRepoUrl: linkMap.get(t.id) ?? null,
      tasksDone: teamTaskRows.filter((tk) => tk.status === "done").length,
      tasksTotal: teamTaskRows.length,
      devlogCount: dl?.count ?? 0,
      lastDevlogAt: dl?.lastAt ?? null,
      gameTitle: g?.title ?? null,
      gameStatus: g?.status ?? null,
      hasFinalVersion: !!g?.finalVersionId,
    };
  });
}

export async function getTeamWorkspace(actor: Actor, eventId: string, teamId: string) {
  if (!can(actor, "jam.manage", { eventId })) await assertActiveTeamAccess(actor, eventId, teamId);
  const [tasks, devlogs, link, support] = await Promise.all([
    repo.listTeamTasks(teamId),
    repo.listDevlogs(teamId),
    repo.findTeamLink(teamId),
    repo.listSupportForTeam(eventId, teamId),
  ]);
  return { tasks, devlogs, link, support };
}

export async function listEventSupportRequests(actor: Actor, eventId: string) {
  if (!can(actor, "jam.support", { eventId })) throw notFound();
  return repo.listSupportForEvent(eventId);
}
