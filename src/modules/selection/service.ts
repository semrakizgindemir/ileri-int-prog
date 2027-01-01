import "server-only";
import { toCsv } from "@/lib/csv";
import { db, isUniqueViolation } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getSettingsSnapshot } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { placeFairCandidates, toClassBucket, type FairCandidate } from "./algorithm";
import { fetchGithubProfile, type FetchLike } from "./github";
import * as repo from "./repo";
import { computeFinalScore, computeWeightedEvaluation, type ScoreBreakdown } from "./scoring";
import { criterionSchema, evaluationSchema, manualDecisionSchema, studentStatusSchema } from "./validation";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

function assertReviewer(actor: Actor, eventId: string) {
  if (!can(actor, "application.review", { eventId })) throw notFound();
}

// ---------------------------------------------------------------- kriterler
export async function listCriteria(actor: Actor, eventId: string) {
  assertReviewer(actor, eventId);
  return repo.listCriteria(eventId);
}

export async function createCriterion(actor: Actor, eventId: string, input: unknown) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  const p = criterionSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  try {
    return await db().transaction(async (tx) => {
      const row = await repo.insertCriterion({ eventId, ...p.data }, tx);
      await recordAudit({ actorUserId: actor.userId, action: "selection.criterion_create", resourceType: "selection_criterion", resourceId: row.id, eventId, metadata: { name: row.name, weight: row.weight } }, tx);
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu isimde bir kriter zaten var.");
    throw e;
  }
}

export async function deleteCriterion(actor: Actor, eventId: string, criterionId: string) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  if (!isUuid(criterionId)) throw notFound();
  const row = await db().transaction(async (tx) => {
    const r = await repo.deleteCriterion(eventId, criterionId, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "selection.criterion_delete", resourceType: "selection_criterion", resourceId: r.id, eventId }, tx);
    return r;
  });
  if (!row) throw notFound();
  return row;
}

// ---------------------------------------------------------------- transkript / öğrenci durumu incelemesi
export async function verifyStudentStatus(actor: Actor, eventId: string, applicationId: string, input: unknown) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  if (!isUuid(applicationId)) throw notFound();
  const p = studentStatusSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const row = await db().transaction(async (tx) => {
    const r = await repo.updateStudentStatus(eventId, applicationId, p.data.studentStatus, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "application.student_status", resourceType: "application", resourceId: r.id, eventId, metadata: { studentStatus: p.data.studentStatus } }, tx);
    return r;
  });
  if (!row) throw notFound();
  return row;
}

// ---------------------------------------------------------------- bağımsız organizatör puanı + özel not
export async function saveEvaluation(actor: Actor, eventId: string, applicationId: string, input: unknown) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  if (!isUuid(applicationId)) throw notFound();
  const app = await repo.findEventApplication(eventId, applicationId);
  if (!app) throw notFound();
  const p = evaluationSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const criteria = await repo.listCriteria(eventId);
  const calc = computeWeightedEvaluation(criteria, p.data.scores);
  if (!calc.ok) throw validationError(calc.error);

  return db().transaction(async (tx) => {
    const row = await repo.upsertEvaluation(
      {
        applicationId: app.app.id,
        evaluatorUserId: actor.userId,
        scores: calc.normalized,
        totalScore: calc.total.toFixed(2),
        privateNote: p.data.privateNote,
      },
      tx,
    );
    await recordAudit({ actorUserId: actor.userId, action: "selection.evaluate", resourceType: "application", resourceId: app.app.id, eventId, metadata: { totalScore: calc.total } }, tx);
    return row;
  });
}

// ---------------------------------------------------------------- GitHub API değerlendirmesi (kabul 21)
export async function refreshGithubSnapshot(
  actor: Actor,
  eventId: string,
  applicationId: string,
  opts: { fetchFn?: FetchLike; timeoutMs?: number } = {},
) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  if (!isUuid(applicationId)) throw notFound();
  const app = await repo.findEventApplication(eventId, applicationId);
  if (!app) throw notFound();
  if (!app.app.githubUsername) throw validationError("Bu başvuruda GitHub kullanıcı adı yok.");

  const res = await fetchGithubProfile(app.app.githubUsername, opts);
  const snap = await repo.upsertGithubSnapshot({
    applicationId: app.app.id,
    username: app.app.githubUsername,
    status: res.status,
    publicRepos: res.status === "ok" ? res.publicRepos : null,
    followers: res.status === "ok" ? res.activeRepos : null,
    totalStars: res.status === "ok" ? Math.round(res.readmeRatio * 100) : null,
    topLanguages: res.status === "ok" ? res.topLanguages : null,
    computedScore: res.status === "ok" ? res.computedScore : null,
    errorMessage: res.status === "ok" ? null : res.errorMessage,
  });
  await recordAudit({ actorUserId: actor.userId, action: "selection.github_refresh", resourceType: "application", resourceId: app.app.id, eventId, metadata: { status: res.status } });
  return snap;
}

// ---------------------------------------------------------------- inceleme listesi & detay
export type ReviewFilters = {
  category?: string;
  status?: string;
  studentStatus?: string;
  facultyId?: string;
  grade?: string;
  q?: string;
};

export type ApplicationReviewSummary = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  studentNo: string;
  phone: string;
  facultyId: string;
  facultyName: string;
  departmentName: string;
  grade: number;
  gpa: string;
  category: string;
  status: string;
  studentStatus: string;
  transcriptFileId: string;
  githubUsername: string | null;
  portfolioUrl: string | null;
  experience: string | null;
  technologies: string | null;
  motivation: string | null;
  answers: Array<{ id: string; label: string; value: string }>;
  createdAt: Date;
  hasPreviousRejection: boolean;
  evaluationCount: number;
  myEvaluation: { scores: Record<string, number>; totalScore: number; privateNote: string | null } | null;
  evaluations: Array<{ evaluatorUserId: string; evaluatorName: string; totalScore: number; privateNote: string | null; updatedAt: Date }>;
  github: {
    status: string;
    publicRepos: number | null;
    followers: number | null;
    totalStars: number | null;
    topLanguages: string[] | null;
    computedScore: number | null;
    errorMessage: string | null;
    fetchedAt: Date;
  } | null;
  score: ScoreBreakdown;
  decision: { decision: string; rankOrder: number | null; isManual: boolean; reason: string | null; decidedAt: Date } | null;
};

async function loadScoringSettings(eventId: string) {
  const read = await getSettingsSnapshot(eventId);
  return {
    minScore: read("selection.min_score"),
    grade23Bonus: read("selection.priority_grade_2_3_bonus"),
    prevRejectedBonus: read("selection.priority_prev_rejected_bonus"),
    githubWeight: read("selection.github_weight"),
    quotaProgrammer: read("quota.programmer"),
    quotaDesigner: read("quota.designer"),
    classBalanceAlpha: read("selection.class_balance_alpha") / 100,
    waitlistPercent: read("selection.waitlist_percent"),
    extendedRule: read("selection.extended_rule"),
    extendedPenalty: read("selection.extended_penalty"),
  };
}

export async function listApplicationsForReview(actor: Actor, eventId: string, filters: ReviewFilters = {}): Promise<ApplicationReviewSummary[]> {
  assertReviewer(actor, eventId);
  const [rows, evals, snaps, decisions, prevRej, cfg] = await Promise.all([
    repo.listEventApplications(eventId),
    repo.listEvaluationsForEvent(eventId),
    repo.listGithubSnapshotsForEvent(eventId),
    repo.listDecisions(eventId),
    repo.findPreviouslyRejectedForEvent(eventId),
    loadScoringSettings(eventId),
  ]);
  if (rows.length === 0) return [];

  const evalMap = new Map<string, typeof evals>();
  for (const e of evals) {
    const arr = evalMap.get(e.eval.applicationId) ?? [];
    arr.push(e);
    evalMap.set(e.eval.applicationId, arr);
  }
  const snapMap = new Map(snaps.map((s) => [s.applicationId, s]));
  const decMap = new Map(decisions.map((d) => [d.applicationId, d]));

  let items: ApplicationReviewSummary[] = rows.map(({ app, facultyName, departmentName, email }) => {
    const appEvals = evalMap.get(app.id) ?? [];
    const mine = appEvals.find((e) => e.eval.evaluatorUserId === actor.userId);
    const snap = snapMap.get(app.id) ?? null;
    const dec = decMap.get(app.id) ?? null;
    const hasPreviousRejection = prevRej.byUser.has(app.userId) || prevRej.byNo.has(app.studentNo);
    const score = computeFinalScore({
      evaluatorTotals: appEvals.map((e) => Number(e.eval.totalScore)),
      githubScore: snap?.status === "ok" ? snap.computedScore : null,
      githubWeight: cfg.githubWeight,
      grade: app.grade,
      grade23Bonus: cfg.grade23Bonus,
      hasPreviousRejection,
      prevRejectedBonus: cfg.prevRejectedBonus,
      extendedRule: cfg.extendedRule,
      extendedPenalty: cfg.extendedPenalty,
    });
    return {
      id: app.id,
      userId: app.userId,
      fullName: app.fullName,
      email,
      studentNo: app.studentNo,
      phone: app.phone,
      facultyId: app.facultyId,
      facultyName,
      departmentName,
      grade: app.grade,
      gpa: app.gpa,
      category: app.category,
      status: app.status,
      studentStatus: app.studentStatus,
      transcriptFileId: app.transcriptFileId,
      githubUsername: app.githubUsername,
      portfolioUrl: app.portfolioUrl,
      experience: app.experience,
      technologies: app.technologies,
      motivation: app.motivation,
      answers: app.answers,
      createdAt: app.createdAt,
      hasPreviousRejection,
      evaluationCount: appEvals.length,
      myEvaluation: mine ? { scores: mine.eval.scores, totalScore: Number(mine.eval.totalScore), privateNote: mine.eval.privateNote } : null,
      // Bağımsız puanlama gizliliği (02-dilim-3.3 §3): değerlendirici kendi puanını vermeden diğerlerininkini göremez
      evaluations: mine
        ? appEvals.map((e) => ({
            evaluatorUserId: e.eval.evaluatorUserId,
            evaluatorName: e.evaluatorName,
            totalScore: Number(e.eval.totalScore),
            privateNote: e.eval.privateNote,
            updatedAt: e.eval.updatedAt,
          }))
        : [],
      github: snap
        ? {
            status: snap.status,
            publicRepos: snap.publicRepos,
            followers: snap.followers,
            totalStars: snap.totalStars,
            topLanguages: snap.topLanguages,
            computedScore: snap.computedScore,
            errorMessage: snap.errorMessage,
            fetchedAt: snap.fetchedAt,
          }
        : null,
      score,
      decision: dec ? { decision: dec.decision, rankOrder: dec.rankOrder, isManual: dec.isManual, reason: dec.reason, decidedAt: dec.decidedAt } : null,
    };
  });

  if (filters.category) items = items.filter((i) => i.category === filters.category);
  if (filters.status) items = items.filter((i) => i.status === filters.status);
  if (filters.studentStatus) items = items.filter((i) => i.studentStatus === filters.studentStatus);
  if (filters.facultyId) items = items.filter((i) => i.facultyId === filters.facultyId);
  if (filters.grade) items = items.filter((i) => String(i.grade) === filters.grade);
  if (filters.q?.trim()) {
    const q = filters.q.trim().toLocaleLowerCase("tr-TR");
    items = items.filter((i) => i.fullName.toLocaleLowerCase("tr-TR").includes(q) || i.studentNo.includes(q) || i.email.toLowerCase().includes(q));
  }

  return items.sort(compareCandidates);
}

export async function getApplicationForReview(actor: Actor, eventId: string, applicationId: string) {
  assertReviewer(actor, eventId);
  if (!isUuid(applicationId)) throw notFound();
  const all = await listApplicationsForReview(actor, eventId);
  const found = all.find((i) => i.id === applicationId);
  if (!found) throw notFound();
  return found;
}

function compareCandidates(a: ApplicationReviewSummary, b: ApplicationReviewSummary) {
  if (b.score.finalScore !== a.score.finalScore) return b.score.finalScore - a.score.finalScore;
  if (a.hasPreviousRejection !== b.hasPreviousRejection) return a.hasPreviousRejection ? -1 : 1;
  const a23 = a.grade === 2 || a.grade === 3 ? 1 : 0;
  const b23 = b.grade === 2 || b.grade === 3 ? 1 : 0;
  if (b23 !== a23) return b23 - a23;
  if (Number(b.gpa) !== Number(a.gpa)) return Number(b.gpa) - Number(a.gpa);
  return a.createdAt.getTime() - b.createdAt.getTime();
}

// ---------------------------------------------------------------- otomatik sınıf-adil sıralama ve asil/yedek ataması
/** Kimin asil, yedek ya da ret olacağını hesaplar; hiçbir şey yazmaz (düğmeye basmadan önceki önizleme de bunu kullanır). */
async function planAutoAssign(actor: Actor, eventId: string) {
  const [items, cfg] = await Promise.all([listApplicationsForReview(actor, eventId), loadScoringSettings(eventId)]);
  const quotas = { programmer: cfg.quotaProgrammer, designer: cfg.quotaDesigner } as const;

  const updates: Array<{ appId: string; decision: "accepted" | "waitlisted" | "rejected"; rankOrder: number | null }> = [];

  for (const cat of ["programmer", "designer"] as const) {
    const catItems = items.filter((i) => i.category === cat && i.status !== "withdrawn");
    const manualAccepted = catItems.filter((i) => i.decision?.isManual && i.decision.decision === "accepted").length;
    const remainingQuota = Math.max(0, quotas[cat] - manualAccepted);
    const waitlistSize = Math.ceil((quotas[cat] * cfg.waitlistPercent) / 100);

    const eligible: FairCandidate[] = [];
    for (const item of catItems) {
      if (item.decision?.isManual) continue; // gerekçeli manuel karar korunur
      const excludedByExtended = cfg.extendedRule === "exclude" && item.grade >= 5;
      const isEligible = !excludedByExtended && item.studentStatus !== "rejected" && item.score.finalScore >= cfg.minScore;
      if (isEligible) {
        eligible.push({
          id: item.id,
          bucket: toClassBucket(item.grade),
          total: item.score.finalScore,
          gpa: Number(item.gpa),
          createdAtMs: item.createdAt.getTime(),
        });
      } else {
        updates.push({ appId: item.id, decision: "rejected", rankOrder: null });
      }
    }

    const placed = placeFairCandidates(eligible, {
      quota: remainingQuota,
      waitlistSize,
      alpha: cfg.classBalanceAlpha,
    });

    for (const a of placed.asil) updates.push({ appId: a.id, decision: "accepted", rankOrder: manualAccepted + a.rank });
    for (const w of placed.yedek) updates.push({ appId: w.id, decision: "waitlisted", rankOrder: w.waitlistRank });
    for (const r of placed.secilmedi) updates.push({ appId: r.id, decision: "rejected", rankOrder: null });
  }

  const n = (d: string) => updates.filter((u) => u.decision === d).length;
  return {
    updates,
    counts: { accepted: n("accepted"), waitlisted: n("waitlisted"), rejected: n("rejected"), manual: items.filter((i) => i.decision?.isManual && i.status !== "withdrawn").length,
      unscored: items.filter((i) => !i.decision?.isManual && i.status !== "withdrawn" && i.evaluationCount === 0).length },
  };
}

export async function previewAutoAssign(actor: Actor, eventId: string) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  return (await planAutoAssign(actor, eventId)).counts;
}

export async function autoAssignSelection(actor: Actor, eventId: string) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  const { updates, counts } = await planAutoAssign(actor, eventId);
  await db().transaction(async (tx) => {
    await repo.batchUpsertDecisions(
      updates.map((u) => ({
        applicationId: u.appId,
        eventId,
        decision: u.decision,
        rankOrder: u.rankOrder,
        isManual: false,
        reason: null,
        decidedBy: actor.userId,
      })),
      tx,
    );
    for (const status of ["accepted", "waitlisted", "rejected"] as const) {
      const ids = updates.filter((u) => u.decision === status).map((u) => u.appId);
      if (ids.length > 0) await repo.batchUpdateApplicationStatus(eventId, status, ids, tx);
    }
    await recordAudit({ actorUserId: actor.userId, action: "selection.auto_assign", resourceType: "event", resourceId: eventId, eventId, metadata: { count: updates.length } }, tx);
  });

  return { accepted: counts.accepted, waitlisted: counts.waitlisted, rejected: counts.rejected };
}

// ---------------------------------------------------------------- gerekçeli manuel seçim
export async function setManualDecision(actor: Actor, eventId: string, applicationId: string, input: unknown) {
  assertReviewer(actor, eventId);
  await assertNotArchived(eventId);
  if (!isUuid(applicationId)) throw notFound();
  const app = await repo.findEventApplication(eventId, applicationId);
  if (!app) throw notFound();
  const p = manualDecisionSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);

  return db().transaction(async (tx) => {
    const dec = await repo.upsertDecision(
      {
        applicationId: app.app.id,
        eventId,
        decision: p.data.decision,
        rankOrder: p.data.decision === "rejected" ? null : (p.data.rankOrder ?? null),
        isManual: true,
        reason: p.data.reason,
        decidedBy: actor.userId,
      },
      tx,
    );
    await repo.updateApplicationStatus(eventId, app.app.id, p.data.decision, tx);
    await recordAudit(
      { actorUserId: actor.userId, action: "selection.manual_decision", resourceType: "application", resourceId: app.app.id, eventId, metadata: { decision: p.data.decision } },
      tx,
    );
    return dec;
  });
}

// ---------------------------------------------------------------- dışa aktarma (CSV — TR Excel ; + formül enjeksiyonu koruması)
export async function exportSelectionCsv(actor: Actor, eventId: string) {
  assertReviewer(actor, eventId);
  const items = await listApplicationsForReview(actor, eventId);
  const csv = toCsv(items, [
    { header: "Ad Soyad", value: (i) => i.fullName },
    { header: "E-posta", value: (i) => i.email },
    { header: "Öğrenci No", value: (i) => i.studentNo },
    { header: "Fakülte", value: (i) => i.facultyName },
    { header: "Bölüm", value: (i) => i.departmentName },
    { header: "Sınıf", value: (i) => i.grade },
    { header: "GNO", value: (i) => i.gpa },
    { header: "Kategori", value: (i) => i.category },
    { header: "Öğrenci Durumu", value: (i) => i.studentStatus },
    { header: "Önceki Ret", value: (i) => (i.hasPreviousRejection ? "Evet" : "Hayır") },
    { header: "Değerlendirici Ort.", value: (i) => i.score.evaluatorAvg ?? "" },
    { header: "GitHub Puanı", value: (i) => i.score.githubScore ?? "" },
    { header: "Sınıf Bonusu", value: (i) => i.score.gradeBonus },
    { header: "Önceki Ret Bonusu", value: (i) => i.score.prevRejectedBonus },
    { header: "Uzatmalı Kesinti", value: (i) => i.score.extendedPenalty },
    { header: "Toplam Puan", value: (i) => i.score.finalScore },
    { header: "Karar", value: (i) => i.decision?.decision ?? i.status },
    { header: "Sıra", value: (i) => i.decision?.rankOrder ?? "" },
    { header: "Manuel mi", value: (i) => (i.decision?.isManual ? "Evet" : "Hayır") },
    { header: "Gerekçe", value: (i) => i.decision?.reason ?? "" },
  ]);
  await recordAudit({ actorUserId: actor.userId, action: "selection.export", resourceType: "event", resourceId: eventId, eventId, metadata: { count: items.length } });
  return csv;
}
