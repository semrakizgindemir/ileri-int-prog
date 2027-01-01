import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { AppError, conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { isActiveTeamMember } from "../teams/service";
import { computeJuryRanking } from "./ranking";
import * as repo from "./repo";
import { AWARD_KINDS, juryEvaluations, publicVotes } from "./schema";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const criterionItemSchema = z
  .object({
    key: z.string().trim().regex(/^[a-z][a-z0-9_]{1,31}$/, "Kriter anahtarı küçük harf/rakam/alt çizgi olmalı."),
    label: z.string().trim().min(2).max(80),
    weight: z.number().int("Ağırlık tam sayı olmalı.").min(1, "Ağırlık en az 1 olmalı.").max(100),
    minScore: z.number().int().min(0).max(99).default(0),
    maxScore: z.number().int().min(1).max(100).default(10),
  })
  .strict()
  .refine((c) => c.maxScore > c.minScore, "Üst puan alt puandan büyük olmalı.");

const criteriaListSchema = z
  .array(criterionItemSchema)
  .min(1, "En az 1 kriter tanımlanmalı.")
  .max(12, "En fazla 12 kriter tanımlanabilir.")
  .refine((xs) => new Set(xs.map((x) => x.key)).size === xs.length, "Kriter anahtarları benzersiz olmalı.")
  .refine((xs) => xs.reduce((s, x) => s + x.weight, 0) === 100, "Ağırlıklar toplamı tam 100 olmalı.");

/**
 * Kabul 15: Hatalı ağırlıklar (toplam ≠ 100, negatif, sıfır, ondalık, boş, tekrar anahtar) atomik olarak reddedilir.
 * Kilitli kriter seti değiştirilemez (hem servis hem DB tetikleyici).
 */
export async function setJuryCriteria(actor: Actor, eventId: string, items: unknown) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = criteriaListSchema.safeParse(items);
  if (!p.success) throw validationError(p.error.issues[0]!.message);

  return db().transaction(async (tx) => {
    await repo.lockCriteriaSet(eventId, tx);
    const set = await repo.findCriteriaSet(eventId, tx);
    if (set?.status === "locked") throw conflict("Jüri kriter seti kilitli olduğu için değiştirilemez.");
    if (!set) await repo.upsertCriteriaSet({ eventId, status: "draft", resultsPublished: false }, tx);

    const rows = await repo.replaceCriteria(
      eventId,
      p.data.map((c, idx) => ({ eventId, ...c, sortOrder: idx })),
      tx,
    );
    await recordAudit({ actorUserId: actor.userId, action: "judging.criteria_set", resourceType: "event", resourceId: eventId, eventId, metadata: { count: rows.length } }, tx);
    return rows;
  });
}

export async function lockJuryCriteriaSet(actor: Actor, eventId: string, clock: Clock = systemClock) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  return db().transaction(async (tx) => {
    await repo.lockCriteriaSet(eventId, tx);
    const criteria = await repo.listCriteria(eventId, tx);
    const sum = criteria.reduce((s, c) => s + c.weight, 0);
    if (criteria.length === 0 || sum !== 100) throw validationError("Kilitlenmeden önce kriter ağırlıkları toplamı 100 olmalı.");
    const cur = await repo.findCriteriaSet(eventId, tx);
    const updated = await repo.upsertCriteriaSet(
      {
        eventId,
        status: "locked",
        lockedAt: clock.now(),
        lockedBy: actor.userId,
        announceAt: cur?.announceAt ?? null,
        resultsPublished: cur?.resultsPublished ?? false,
        votingOpensAt: cur?.votingOpensAt ?? null,
        votingClosesAt: cur?.votingClosesAt ?? null,
      },
      tx,
    );
    await recordAudit({ actorUserId: actor.userId, action: "judging.criteria_lock", resourceType: "event", resourceId: eventId, eventId }, tx);
    return updated;
  });
}

/** Jüriyi kesinleştirilmiş bir oyuna atar (çıkar çatışması kontrolü: kendi takımına atanamaz). */
export async function assignJurorToGame(actor: Actor, eventId: string, input: { jurorId: string; gameId: string }) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(input.jurorId) || !isUuid(input.gameId)) throw notFound();
  if (!(await repo.hasJuryRole(eventId, input.jurorId))) throw validationError("Seçilen kullanıcının bu etkinlikte jüri rolü yok.");
  const game = await repo.findGame(eventId, input.gameId);
  if (!game || !game.finalVersionId) throw validationError("Yalnızca kesinleştirilmiş sürümü olan oyunlara jüri atanabilir.");
  if (await repo.isEverMemberOfTeam(game.teamId, input.jurorId)) {
    throw conflict("Çıkar çatışması: jüri üyesi kendi takımının oyununa atanamaz.");
  }
  const row = await repo.insertAssignment({ eventId, jurorId: input.jurorId, gameId: game.id, assignedBy: actor.userId });
  await recordAudit({ actorUserId: actor.userId, action: "judging.assign", resourceType: "game", resourceId: game.id, eventId, metadata: { jurorId: input.jurorId } });
  return row;
}

/** Onaylanmamış bir jüri atamasını kaldırır (onaylanmış değerlendirmesi olan atama silinemez). */
export async function removeJurorAssignment(actor: Actor, eventId: string, assignmentId: string) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(assignmentId)) throw notFound();
  return db().transaction(async (tx) => {
    const existing = await repo.findAssignmentById(eventId, assignmentId, tx);
    if (!existing) throw notFound();
    const ev = await repo.findEvaluation(existing.gameId, existing.jurorId, tx);
    if (ev?.status === "approved") {
      throw conflict("Onaylanmış değerlendirmesi bulunan jüri ataması kaldırılamaz.");
    }
    await repo.deleteAssignment(eventId, assignmentId, tx);
    await recordAudit({
      actorUserId: actor.userId,
      action: "judging.unassign",
      resourceType: "game",
      resourceId: existing.gameId,
      eventId,
      metadata: { jurorId: existing.jurorId },
    }, tx);
    return existing;
  });
}

/**
 * Kabul 14: Jüri yalnızca KENDİNE atanmış oyuna taslak puan yazar; başka jürinin değerlendirmesini değiştiremez (404).
 * İlk puan yazıldığında kriter seti otomatik kilitlenir.
 */
export async function saveJuryDraftScores(
  actor: Actor,
  eventId: string,
  gameId: string,
  input: { scores: Record<string, number>; feedback?: string | null; targetEvaluationId?: string },
  clock: Clock = systemClock,
) {
  if (!can(actor, "judging.score", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(gameId)) throw notFound();

  // Kabul 14: İstemci başka jürinin evaluationId'sini gönderirse 404!
  if (input.targetEvaluationId) {
    if (!isUuid(input.targetEvaluationId)) throw notFound();
    const target = await repo.findEvaluationById(input.targetEvaluationId);
    if (!target || target.jurorId !== actor.userId || target.gameId !== gameId) throw notFound();
  }

  const assignment = await repo.findAssignment(eventId, actor.userId, gameId);
  if (!assignment) throw notFound("Bu oyun sana atanmamış.");

  const criteria = await repo.listCriteria(eventId);
  if (criteria.length === 0) throw validationError("Değerlendirme kriterleri henüz tanımlanmamış.");
  const byId = new Map(criteria.map((c) => [c.id, c]));

  for (const [cid, val] of Object.entries(input.scores)) {
    const c = byId.get(cid);
    if (!c) throw validationError("Geçersiz kriter kimliği.");
    if (typeof val !== "number" || Number.isNaN(val) || val < c.minScore || val > c.maxScore) {
      throw validationError(`${c.label}: puan ${c.minScore}–${c.maxScore} arasında olmalı.`);
    }
  }

  return db().transaction(async (tx) => {
    const existing = await repo.findEvaluation(gameId, actor.userId, tx);
    if (existing?.status === "approved") throw conflict("Onaylanmış değerlendirme değiştirilemez.");

    // Kriter setini ilk puan girişinde otomatik kilitle
    const set = await repo.findCriteriaSet(eventId, tx);
    if (set && set.status !== "locked") {
      await repo.upsertCriteriaSet({ ...set, status: "locked", lockedAt: clock.now(), lockedBy: actor.userId }, tx);
    }

    const ev = await repo.upsertEvaluation(
      { eventId, gameId, jurorId: actor.userId, status: "draft", feedback: input.feedback?.trim().slice(0, 3000) || null },
      tx,
    );
    for (const [cid, val] of Object.entries(input.scores)) {
      await repo.upsertScore(ev.id, cid, val.toFixed(2), tx);
    }
    return ev;
  });
}

/** Kabul 14: Jüri değerlendirmesini onaylar ve kilitler (sonrasında hem servis hem DB tetikleyici değişiklikleri engeller). */
export async function approveJuryEvaluation(actor: Actor, eventId: string, gameId: string, clock: Clock = systemClock) {
  if (!can(actor, "judging.score", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(gameId)) throw notFound();

  return db().transaction(async (tx) => {
    const ev = await repo.findEvaluation(gameId, actor.userId, tx);
    if (!ev) throw notFound("Önce taslak puan girin.");
    if (ev.status === "approved") throw conflict("Bu değerlendirme zaten onaylanmış.");

    const criteria = await repo.listCriteria(eventId, tx);
    const scores = await repo.listScoresForEvaluations([ev.id], tx);
    const scoredIds = new Set(scores.map((s) => s.criterionId));
    if (criteria.some((c) => !scoredIds.has(c.id))) throw validationError("Tüm kriterler puanlanmadan onaylanamaz.");
    if (!ev.feedback || ev.feedback.trim().length < 5) throw validationError("Onay için yazılı geri bildirim (en az 5 karakter) zorunludur.");

    const [updated] = await tx
      .update(juryEvaluations)
      .set({ status: "approved", approvedAt: clock.now(), updatedAt: clock.now() })
      .where(and(eq(juryEvaluations.id, ev.id), eq(juryEvaluations.jurorId, actor.userId)))
      .returning();
    await recordAudit({ actorUserId: actor.userId, action: "judging.approve", resourceType: "jury_evaluation", resourceId: ev.id, eventId }, tx);
    return updated!;
  });
}

export async function configureResultsAndVoting(
  actor: Actor,
  eventId: string,
  input: { announceAt?: Date | null; resultsPublished?: boolean; votingOpensAt?: Date | null; votingClosesAt?: Date | null },
) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const cur = await repo.findCriteriaSet(eventId);
  return repo.upsertCriteriaSet({
    eventId,
    status: cur?.status ?? "draft",
    lockedAt: cur?.lockedAt ?? null,
    lockedBy: cur?.lockedBy ?? null,
    announceAt: input.announceAt !== undefined ? input.announceAt : (cur?.announceAt ?? null),
    resultsPublished: input.resultsPublished !== undefined ? input.resultsPublished : (cur?.resultsPublished ?? false),
    votingOpensAt: input.votingOpensAt !== undefined ? input.votingOpensAt : (cur?.votingOpensAt ?? null),
    votingClosesAt: input.votingClosesAt !== undefined ? input.votingClosesAt : (cur?.votingClosesAt ?? null),
  });
}

/** Sonuçlar herkese açıldı mı? Yalnızca evet/hayır; sıralama bilgisi dönmez. */
export async function areResultsAnnounced(eventId: string, clock: Clock = systemClock) {
  const set = await repo.findCriteriaSet(eventId);
  return !!set?.resultsPublished || (!!set?.announceAt && clock.now() >= set.announceAt);
}

/** Planlı sonuç açıklama kapısı: açıklanmadan önce yalnızca organizatör görür, diğerlerine 404. */
export async function getEventResults(actor: Actor | null, eventId: string, clock: Clock = systemClock) {
  const set = await repo.findCriteriaSet(eventId);
  const isManager = !!actor && can(actor, "judging.manage", { eventId });
  const isAnnounced = !!set?.resultsPublished || (!!set?.announceAt && clock.now() >= set.announceAt);
  if (!isManager && !isAnnounced) throw notFound();

  const [criteria, gameRows, approvedEvals, voteCounts, awardList] = await Promise.all([
    repo.listCriteria(eventId),
    repo.listFinalizedGamesForEvent(eventId),
    repo.listApprovedEvaluationsForEvent(eventId),
    repo.countPublicVotesByGame(eventId),
    repo.listAwardsWithResults(eventId),
  ]);
  const allScores = await repo.listScoresForEvaluations(approvedEvals.map((e) => e.id));
  const scoresByEval = new Map<string, Record<string, number>>();
  for (const s of allScores) {
    const rec = scoresByEval.get(s.evaluationId) ?? {};
    rec[s.criterionId] = Number(s.score);
    scoresByEval.set(s.evaluationId, rec);
  }

  const ranking = computeJuryRanking(
    criteria,
    gameRows.map(({ game, teamName }) => ({
      gameId: game.id,
      title: game.title,
      teamName,
      finalizedAtMs: game.updatedAt.getTime(),
      publicVotes: voteCounts.get(game.id) ?? 0,
      approvedEvaluations: approvedEvals
        .filter((e) => e.gameId === game.id)
        .map((e) => ({ scores: scoresByEval.get(e.id) ?? {} })),
    })),
  );
  return { announced: isAnnounced, ranking, awards: awardList };
}

export async function createAward(actor: Actor, eventId: string, input: { name: string; kind: (typeof AWARD_KINDS)[number]; rankN?: number; criterionId?: string }) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (input.name.trim().length < 2) throw validationError("Ödül adı en az 2 karakter olmalı.");
  return repo.insertAward({ eventId, name: input.name.trim(), kind: input.kind, rankN: input.rankN ?? null, criterionId: input.criterionId ?? null });
}

export async function assignAwardWinner(actor: Actor, eventId: string, input: { awardId: string; gameId: string; place?: number; note?: string }) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(input.awardId) || !isUuid(input.gameId)) throw notFound();
  const game = await repo.findGame(eventId, input.gameId);
  if (!game) throw notFound();
  return repo.insertAwardResult({ awardId: input.awardId, gameId: game.id, place: input.place ?? 1, note: input.note?.trim() || null });
}

/**
 * Kabul 24: Halk favorisi oylaması (K5).
 * - Yalnızca etkinlikte rolü olan giriş yapmış kullanıcılar, etkinlik başına 1 oy (`DB UNIQUE(event_id, user_id)`).
 * - Kendi takımının oyununa oy verilemez; yayınlanmamış oyuna oy verilemez; oylama penceresi dışı reddedilir.
 * - `INSERT … ON CONFLICT DO NOTHING` + sayaçsız `COUNT(*)`: eş zamanlı oylarda %100 tutarlı.
 */
/** Oylama açık mı? Değilse nedenini söyleyen hatayı fırlatır (kim olduğuna bakmaz). */
async function assertVotingOpen(eventId: string, clock: Clock) {
  await assertNotArchived(eventId);
  const set = await repo.findCriteriaSet(eventId);
  const now = clock.now();
  if (set?.votingOpensAt && now < set.votingOpensAt) throw validationError("Halk oylaması henüz başlamadı.");
  if (set?.votingClosesAt && now >= set.votingClosesAt) throw validationError("Halk oylaması sona erdi.");
}

async function assertCanVote(actor: Actor, eventId: string, gameId: string, clock: Clock) {
  if (!isUuid(gameId)) throw notFound();
  await assertVotingOpen(eventId, clock);
  if (!actor.isSystemAdmin && !(await repo.hasAnyEventRole(eventId, actor.userId))) {
    throw forbidden("Oy kullanmak için bu etkinlikte aktif bir rolün olmalı.");
  }

  const game = await repo.findGame(eventId, gameId);
  if (!game || game.status !== "published") throw notFound("Yalnızca yayınlanmış oyunlara oy verilebilir.");
  if (await repo.isEverMemberOfTeam(game.teamId, actor.userId)) {
    throw forbidden("Kendi takımının oyununa oy veremezsin.");
  }
  return game;
}

/** Ekran için: oy verilemiyorsa nedeni, verilebiliyorsa null. Düğme boşuna gösterilmez. */
export async function getVoteBlock(actor: Actor | null, eventId: string, gameId: string, clock: Clock = systemClock): Promise<string | null> {
  try {
    if (actor) await assertCanVote(actor, eventId, gameId, clock);
    else await assertVotingOpen(eventId, clock);
    return null;
  } catch (e) {
    if (e instanceof AppError) return e.code === "conflict" ? "Bu etkinlik bitti, oylama kapalı." : e.message; // conflict: arşiv kilidi
    throw e;
  }
}

export async function castPublicVote(actor: Actor, eventId: string, gameId: string, clock: Clock = systemClock) {
  const game = await assertCanVote(actor, eventId, gameId, clock);
  const now = clock.now();
  return db().transaction(async (tx) => {
    const inserted = await tx
      .insert(publicVotes)
      .values({ eventId, userId: actor.userId, gameId: game.id, votedAt: now })
      .onConflictDoNothing({ target: [publicVotes.eventId, publicVotes.userId] })
      .returning();
    if (inserted.length === 0) throw conflict("Bu etkinlikte zaten oy kullandın.");
    // Oy gizliliği: audit_log'a gameId yazılmaz!
    await recordAudit({ actorUserId: actor.userId, action: "voting.cast", resourceType: "event", resourceId: eventId, eventId }, tx);
    return inserted[0]!;
  });
}

export async function listMyJuryAssignments(actor: Actor, eventId: string) {
  if (!can(actor, "judging.score", { eventId })) throw notFound();
  return repo.listAssignmentsForJuror(eventId, actor.userId);
}

/** Jüri değerlendirme masası: kriterler + jürinin atanan oyunları + mevcut taslak/onaylı puanları. */
export async function listMyJuryAssignmentsDetailed(actor: Actor, eventId: string) {
  if (!can(actor, "judging.score", { eventId })) throw notFound();
  const [criteria, assignments, evals] = await Promise.all([
    repo.listCriteria(eventId),
    repo.listAssignmentsForJuror(eventId, actor.userId),
    repo.listEvaluationsForJuror(eventId, actor.userId),
  ]);
  const scores = await repo.listScoresForEvaluations(evals.map((e) => e.id));
  const evalByGame = new Map(evals.map((e) => [e.gameId, e]));
  return {
    criteria,
    assignments: assignments.map((a) => {
      const ev = evalByGame.get(a.game.id) ?? null;
      const scoreMap: Record<string, number> = {};
      if (ev) {
        for (const s of scores) {
          if (s.evaluationId === ev.id) scoreMap[s.criterionId] = Number(s.score);
        }
      }
      return {
        ...a,
        evaluation: ev ? { id: ev.id, status: ev.status, feedback: ev.feedback ?? "", scores: scoreMap } : null,
      };
    }),
  };
}

/** Organizatör jüri kurulum paneli: kriter seti, kesinleşen oyunlar, atamalar, değerlendirme ilerlemesi ve ödüller. */
export async function getJudgingSetup(actor: Actor, eventId: string) {
  if (!can(actor, "judging.manage", { eventId })) throw notFound();
  const [criteriaSet, criteria, finalizedGames, assignments, evaluations, awards] = await Promise.all([
    repo.findCriteriaSet(eventId),
    repo.listCriteria(eventId),
    repo.listFinalizedGamesForEvent(eventId),
    repo.listAllAssignmentsForEvent(eventId),
    repo.listAllEvaluationsForEvent(eventId),
    repo.listAwardsWithResults(eventId),
  ]);
  return { criteriaSet: criteriaSet ?? null, criteria, finalizedGames, assignments, evaluations, awards };
}

/**
 * Sonuçlar açıklandığında takım üyelerine kendi oyunlarına ait anonimleştirilmiş jüri geri bildirimlerini döner.
 * Açıklama saatinden önce veya yetkisiz kullanıcı için boş dizi döner (bilgi sızıntısı yok).
 */
export async function listFeedbackForTeamGame(
  actor: Actor,
  eventId: string,
  gameId: string,
  clock: Clock = systemClock,
): Promise<Array<{ feedback: string }>> {
  if (!isUuid(gameId)) return [];
  const game = await repo.findGame(eventId, gameId);
  if (!game) return [];
  const allowed = can(actor, "judging.manage", { eventId }) || (await isActiveTeamMember(actor.userId, game.teamId));
  if (!allowed) return [];

  const set = await repo.findCriteriaSet(eventId);
  const isAnnounced = !!set?.resultsPublished || (!!set?.announceAt && clock.now() >= set.announceAt);
  if (!isAnnounced) return [];

  const rows = await repo.listApprovedFeedbackForGame(eventId, game.id);
  return rows.filter((r) => r.feedback && r.feedback.trim().length > 0).map((r) => ({ feedback: r.feedback! }));
}

export async function getMyPublicVote(actor: Actor | null, eventId: string) {
  if (!actor) return null;
  return (await repo.findPublicVote(eventId, actor.userId)) ?? null;
}

/** Yeni etkinliğe önceki etkinliğin kriterleri taslak olarak kopyalanır (PDF 02). */
export async function copyJuryCriteria(actor: Actor, fromEventId: string, toEventId: string) {
  if (!can(actor, "judging.manage", { eventId: fromEventId })) throw notFound();
  const rows = await repo.listCriteria(fromEventId);
  if (rows.length === 0) return;
  await setJuryCriteria(actor, toEventId, rows.map(({ key, label, weight, minScore, maxScore }) => ({ key, label, weight, minScore, maxScore })));
}
