import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications, departments, faculties } from "../applications/schema";
import { users } from "../identity/schema";
import { applicationEvaluations, githubSnapshots, selectionCriteria, selectionDecisions } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;

// ---------------------------------------------------------------- kriterler
export const listCriteria = (eventId: string, x: Executor = db()) =>
  x.select().from(selectionCriteria).where(eq(selectionCriteria.eventId, eventId)).orderBy(asc(selectionCriteria.sortOrder), asc(selectionCriteria.name));

export const insertCriterion = async (v: typeof selectionCriteria.$inferInsert, x: Executor = db()) =>
  (await x.insert(selectionCriteria).values(v).returning())[0]!;

export const deleteCriterion = async (eventId: string, id: string, x: Executor = db()) =>
  (await x.delete(selectionCriteria).where(and(eq(selectionCriteria.id, id), eq(selectionCriteria.eventId, eventId))).returning())[0];

// ---------------------------------------------------------------- başvurular (inceleme)
export const listEventApplications = (eventId: string, x: Executor = db()) =>
  x
    .select({
      app: applications,
      facultyName: faculties.name,
      departmentName: departments.name,
      email: users.email,
    })
    .from(applications)
    .innerJoin(faculties, eq(applications.facultyId, faculties.id))
    .innerJoin(departments, eq(applications.departmentId, departments.id))
    .innerJoin(users, eq(applications.userId, users.id))
    .where(eq(applications.eventId, eventId))
    .orderBy(asc(applications.createdAt));

export const findEventApplication = async (eventId: string, applicationId: string, x: Executor = db()) =>
  (
    await x
      .select({
        app: applications,
        facultyName: faculties.name,
        departmentName: departments.name,
        email: users.email,
      })
      .from(applications)
      .innerJoin(faculties, eq(applications.facultyId, faculties.id))
      .innerJoin(departments, eq(applications.departmentId, departments.id))
      .innerJoin(users, eq(applications.userId, users.id))
      .where(and(eq(applications.eventId, eventId), eq(applications.id, applicationId)))
      .limit(1)
  )[0];

export const updateStudentStatus = async (eventId: string, applicationId: string, studentStatus: string, x: Executor = db()) =>
  (
    await x
      .update(applications)
      .set({ studentStatus, updatedAt: new Date() })
      .where(and(eq(applications.eventId, eventId), eq(applications.id, applicationId)))
      .returning()
  )[0];

export const updateApplicationStatus = async (eventId: string, applicationId: string, status: string, x: Executor = db()) =>
  (
    await x
      .update(applications)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(applications.eventId, eventId), eq(applications.id, applicationId)))
      .returning()
  )[0];

/** Önceki etkinliklerde reddedilmiş adayları tespit eder (userId veya studentNo eşleşmesi — kabul 03). */
export async function findPreviouslyRejected(eventId: string, userIds: string[], studentNos: string[], x: Executor = db()) {
  const byUser = new Set<string>();
  const byNo = new Set<string>();
  if (userIds.length > 0) {
    const rows = await x
      .select({ userId: applications.userId })
      .from(applications)
      .where(and(ne(applications.eventId, eventId), eq(applications.status, "rejected"), inArray(applications.userId, userIds)));
    for (const r of rows) byUser.add(r.userId);
  }
  if (studentNos.length > 0) {
    const rows = await x
      .select({ studentNo: applications.studentNo })
      .from(applications)
      .where(and(ne(applications.eventId, eventId), eq(applications.status, "rejected"), inArray(applications.studentNo, studentNos)));
    for (const r of rows) byNo.add(r.studentNo);
  }
  return { byUser, byNo };
}

/** Daha önceki (farklı) etkinliklerde reddedilmiş kullanıcı / öğrenci no kümesi (1 parametreli sorgu; 2000+ başvuruda bind-param patlamasını önler). */
export async function findPreviouslyRejectedForEvent(eventId: string, x: Executor = db()) {
  const rows = await x
    .select({ userId: applications.userId, studentNo: applications.studentNo })
    .from(applications)
    .where(and(ne(applications.eventId, eventId), eq(applications.status, "rejected")));
  const byUser = new Set<string>();
  const byNo = new Set<string>();
  for (const r of rows) {
    byUser.add(r.userId);
    byNo.add(r.studentNo);
  }
  return { byUser, byNo };
}

// ---------------------------------------------------------------- bağımsız puanlar
export const listEvaluationsForEvent = (eventId: string, x: Executor = db()) =>
  x
    .select({
      eval: applicationEvaluations,
      evaluatorName: users.fullName,
    })
    .from(applicationEvaluations)
    .innerJoin(applications, eq(applicationEvaluations.applicationId, applications.id))
    .innerJoin(users, eq(applicationEvaluations.evaluatorUserId, users.id))
    .where(eq(applications.eventId, eventId));

export const listEvaluationsForApps = (applicationIds: string[], x: Executor = db()) =>
  applicationIds.length === 0
    ? Promise.resolve([])
    : x
        .select({
          eval: applicationEvaluations,
          evaluatorName: users.fullName,
        })
        .from(applicationEvaluations)
        .innerJoin(users, eq(applicationEvaluations.evaluatorUserId, users.id))
        .where(inArray(applicationEvaluations.applicationId, applicationIds));

export const upsertEvaluation = async (
  v: { applicationId: string; evaluatorUserId: string; scores: Record<string, number>; totalScore: string; privateNote: string | null },
  x: Executor = db(),
) =>
  (
    await x
      .insert(applicationEvaluations)
      .values(v)
      .onConflictDoUpdate({
        target: [applicationEvaluations.applicationId, applicationEvaluations.evaluatorUserId],
        set: { scores: v.scores, totalScore: v.totalScore, privateNote: v.privateNote, updatedAt: new Date() },
      })
      .returning()
  )[0]!;

// ---------------------------------------------------------------- GitHub snapshot
export const listGithubSnapshotsForEvent = (eventId: string, x: Executor = db()) =>
  x
    .select({ snap: githubSnapshots })
    .from(githubSnapshots)
    .innerJoin(applications, eq(githubSnapshots.applicationId, applications.id))
    .where(eq(applications.eventId, eventId))
    .then((rows) => rows.map((r) => r.snap));

export const listGithubSnapshots = (applicationIds: string[], x: Executor = db()) =>
  applicationIds.length === 0
    ? Promise.resolve([])
    : x.select().from(githubSnapshots).where(inArray(githubSnapshots.applicationId, applicationIds));

export const upsertGithubSnapshot = async (v: typeof githubSnapshots.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(githubSnapshots)
      .values(v)
      .onConflictDoUpdate({
        target: githubSnapshots.applicationId,
        set: {
          username: v.username,
          status: v.status,
          publicRepos: v.publicRepos,
          followers: v.followers,
          totalStars: v.totalStars,
          topLanguages: v.topLanguages,
          computedScore: v.computedScore,
          errorMessage: v.errorMessage,
          fetchedAt: new Date(),
        },
      })
      .returning()
  )[0]!;

// ---------------------------------------------------------------- kararlar
export const listDecisions = (eventId: string, x: Executor = db()) =>
  x.select().from(selectionDecisions).where(eq(selectionDecisions.eventId, eventId));

export const upsertDecision = async (v: typeof selectionDecisions.$inferInsert, x: Executor = db()) =>
  (
    await x
      .insert(selectionDecisions)
      .values(v)
      .onConflictDoUpdate({
        target: selectionDecisions.applicationId,
        set: {
          decision: v.decision,
          rankOrder: v.rankOrder,
          isManual: v.isManual,
          reason: v.reason,
          decidedBy: v.decidedBy,
          decidedAt: new Date(),
        },
      })
      .returning()
  )[0]!;

/** Toplu karar yazımı (2000+ başvuruda 4000 bireysel sorgu yerine ~4 parçalı INSERT ON CONFLICT). */
export const batchUpsertDecisions = async (rows: Array<typeof selectionDecisions.$inferInsert>, x: Executor = db()) => {
  const now = new Date();
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    await x
      .insert(selectionDecisions)
      .values(chunk)
      .onConflictDoUpdate({
        target: selectionDecisions.applicationId,
        set: {
          decision: sql`excluded.decision`,
          rankOrder: sql`excluded.rank_order`,
          isManual: sql`excluded.is_manual`,
          reason: sql`excluded.reason`,
          decidedBy: sql`excluded.decided_by`,
          decidedAt: now,
        },
      });
  }
};

export const batchUpdateApplicationStatus = async (eventId: string, status: string, appIds: string[], x: Executor = db()) => {
  const now = new Date();
  for (let i = 0; i < appIds.length; i += 500) {
    await x
      .update(applications)
      .set({ status, updatedAt: now })
      .where(and(eq(applications.eventId, eventId), inArray(applications.id, appIds.slice(i, i + 500))));
  }
};
