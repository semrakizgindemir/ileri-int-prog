import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertCronRequest } from "@/lib/cron-auth";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { purgeExpiredTranscripts, submitApplication } from "@/modules/applications/service";
import { archiveEvent } from "@/modules/archive/service";
import { getAttendanceReport, recordManualAttendance } from "@/modules/attendance/service";
import { listAuditLogs } from "@/modules/audit/service";
import { addSponsorContribution, getBudgetReport } from "@/modules/budget/service";
import { issueCertificate, listEventCertificates } from "@/modules/certificates/service";
import { listCreativeCompletion } from "@/modules/creative/service";
import { updateEvent, updateSettings, updateTheme } from "@/modules/events/service";
import { files } from "@/modules/files/schema";
import { __setStorageForTests } from "@/modules/files/storage";
import { can, type Action, type Actor, type Role } from "@/modules/identity/authorization";
import { oneTimeTokens, rateLimits, sessions } from "@/modules/identity/schema";
import { cleanupExpiredAuthRecords, listEventMembers } from "@/modules/identity/service";
import { listAllTeamProgress, setJamTheme } from "@/modules/jam/service";
import { getJudgingSetup, listMyJuryAssignmentsDetailed, setJuryCriteria } from "@/modules/judging/service";
import { createAlbum, listEventMediaGallery } from "@/modules/media/service";
import { listEventAnnouncements } from "@/modules/notifications/announcements";
import { listEmailOutbox } from "@/modules/notifications/service";
import { listAllPayroll } from "@/modules/payroll/service";
import { getEventReport } from "@/modules/reports/service";
import { listApplicationsForReview } from "@/modules/selection/service";
import { listGamesForEvent } from "@/modules/submissions/service";
import { listFormationRuns, previewTeamFormation } from "@/modules/teams/service";
import { createTrainingSession, listTrainingSessions } from "@/modules/training/service";
import { clockMid, formFor, makeFaculty, makeOpenEvent, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const errCode = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;

const ALL_ACTIONS: readonly Action[] = [
  "user.manage",
  "event.create",
  "catalog.manage",
  "profile.update",
  "event.panel.access",
  "event.manage",
  "member.manage",
  "application.review",
  "training.manage",
  "training.teach",
  "attendance.manage",
  "attendance.checkin",
  "payroll.manage",
  "payroll.view_own",
  "creative.submit",
  "creative.manage",
  "team.manage",
  "jam.manage",
  "jam.support",
  "submission.manage",
  "judging.manage",
  "judging.score",
  "announcement.manage",
  "certificate.manage",
  "media.moderate",
  "budget.manage",
  "report.read",
  "training.access",
  "attendance.access",
  "team.access",
  "jam.access",
  "submission.access",
  "certificate.access",
  "media.access",
];

const ALL_ROLES: readonly Role[] = ["organizer", "instructor", "assistant_instructor", "jury", "participant", "applicant"];
const GLOBAL_ONLY = new Set<Action>(["user.manage", "event.create", "catalog.manage"]);

const EXPECTED_BY_ROLE: Record<Role, ReadonlySet<Action>> = {
  organizer: new Set<Action>([
    "event.panel.access", "event.manage", "member.manage", "application.review",
    "training.manage", "training.teach", "training.access",
    "attendance.manage", "attendance.access",
    "payroll.manage", "payroll.view_own",
    "creative.manage",
    "team.manage", "team.access",
    "jam.manage", "jam.support", "jam.access",
    "submission.manage", "submission.access",
    "judging.manage",
    "announcement.manage", "certificate.manage", "certificate.access",
    "media.moderate", "media.access",
    "budget.manage", "report.read",
  ]),
  instructor: new Set<Action>([
    "event.panel.access", "training.teach", "training.access",
    "attendance.manage", "attendance.access",
    "payroll.view_own",
    "jam.support", "jam.access",
    "certificate.access", "media.access",
  ]),
  assistant_instructor: new Set<Action>([
    "event.panel.access", "training.teach", "training.access",
    "attendance.manage", "attendance.access",
    "payroll.view_own",
    "jam.support", "jam.access",
    "certificate.access", "media.access",
  ]),
  jury: new Set<Action>(["event.panel.access", "judging.score", "certificate.access"]),
  participant: new Set<Action>([
    "event.panel.access", "training.access",
    "attendance.checkin", "attendance.access",
    "creative.submit",
    "team.access", "jam.access", "submission.access",
    "certificate.access", "media.access",
  ]),
  applicant: new Set<Action>([]),
};

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
  __setStorageForTests(storage);
});
afterEach(() => {
  __setStorageForTests(undefined);
});

describe("Faz 9.1 — Tam Yetki Matrisi, IDOR Taraması, Arşiv Kilidi ve Bakım Cron'u", () => {
  it("34 eylem × 6 rol matrisi + anonim + sistem yöneticisi + etkinlik kapsamı izolasyonu eksiksiz doğrulanır", () => {
    const EV_A = "11111111-1111-4111-8111-111111111111";
    const EV_B = "22222222-2222-4222-8222-222222222222";
    const USER_1 = "33333333-3333-4333-8333-333333333333";
    const USER_2 = "44444444-4444-4444-8444-444444444444";

    const admin: Actor = { userId: USER_1, isSystemAdmin: true, memberships: [] };

    // Anonim her zaman reddedilir; sistem yöneticisi her eyleme yetkilidir
    for (const action of ALL_ACTIONS) {
      expect(can(null, action, { eventId: EV_A, ownerUserId: USER_1 }), `anon:${action}`).toBe(false);
      expect(can(admin, action, { eventId: EV_A, ownerUserId: USER_2 }), `admin:${action}`).toBe(true);
    }

    // Her rol için 34 eylem × (kendi etkinliği, başka etkinlik, kapsamsız) kontrolü
    for (const role of ALL_ROLES) {
      const actor: Actor = { userId: USER_1, isSystemAdmin: false, memberships: [{ eventId: EV_A, role }] };
      for (const action of ALL_ACTIONS) {
        if (GLOBAL_ONLY.has(action)) {
          expect(can(actor, action, { eventId: EV_A }), `${role}:global:${action}`).toBe(false);
        } else if (action === "profile.update") {
          expect(can(actor, action, { ownerUserId: USER_1 }), `${role}:self_profile`).toBe(true);
          expect(can(actor, action, { ownerUserId: USER_2 }), `${role}:other_profile`).toBe(false);
          expect(can(actor, action, {}), `${role}:empty_profile`).toBe(false);
        } else {
          expect(can(actor, action, { eventId: EV_A }), `${role}:evA:${action}`).toBe(EXPECTED_BY_ROLE[role].has(action));
          expect(can(actor, action, { eventId: EV_B }), `${role}:evB:${action}`).toBe(false);
          expect(can(actor, action, {}), `${role}:noEvent:${action}`).toBe(false);
        }
      }
    }
  });

  it("servis katmanı IDOR taraması: A etkinliği organizatörü/katılımcısı/jürisi B etkinliğinde tüm modüllerde 404/403 alır", async () => {
    const admin = await actorOf((await makeUser("admin-az@example.edu.tr", { admin: true })).id);
    const evA = await makeOpenEvent("authz-ev-a-2026");
    const evB = await makeOpenEvent("authz-ev-b-2026");

    const orgAU = await makeUser("org-a-az@example.edu.tr", { fullName: "Org A" });
    const partAU = await makeUser("part-a-az@example.edu.tr", { fullName: "Part A" });
    const juryAU = await makeUser("jury-a-az@example.edu.tr", { fullName: "Jury A" });
    await grant(admin.userId, orgAU.id, evA.id, "organizer");
    await grant(admin.userId, partAU.id, evA.id, "participant");
    await grant(admin.userId, juryAU.id, evA.id, "jury");
    const [orgA, partA, juryA] = await Promise.all([actorOf(orgAU.id), actorOf(partAU.id), actorOf(juryAU.id)]);

    // Org A → Event B üzerinde hiçbir modüle erişemez (404/403)
    const crossEventChecks: Array<[string, () => Promise<unknown>]> = [
      ["member.manage", () => listEventMembers(orgA, evB.id)],
      ["selection", () => listApplicationsForReview(orgA, evB.id)],
      ["training", () => listTrainingSessions(orgA, evB.id)],
      ["attendance", () => getAttendanceReport(orgA, evB.id)],
      ["payroll", () => listAllPayroll(orgA, evB.id)],
      ["creative", () => listCreativeCompletion(orgA, evB.id)],
      ["teams", () => listFormationRuns(orgA, evB.id)],
      ["jam", () => listAllTeamProgress(orgA, evB.id)],
      ["submissions", () => listGamesForEvent(orgA, evB.id)],
      ["judging.setup", () => getJudgingSetup(orgA, evB.id)],
      ["announcements", () => listEventAnnouncements(orgA, evB.id)],
      ["certificates", () => listEventCertificates(orgA, evB.id)],
      ["media", () => listEventMediaGallery(orgA, evB.id)],
      ["budget", () => getBudgetReport(orgA, evB.id)],
      ["reports", () => getEventReport(orgA, evB.id)],
      ["audit.event", () => listAuditLogs(orgA, { eventId: evB.id })],
      ["audit.global", () => listAuditLogs(orgA)],
      ["outbox.global", () => listEmailOutbox(orgA)],
      ["jury.otherEvent", () => listMyJuryAssignmentsDetailed(juryA, evB.id)],
      ["part.jury", () => listMyJuryAssignmentsDetailed(partA, evA.id)],
      ["jury.training", () => listTrainingSessions(juryA, evA.id)],
      ["jury.media", () => listEventMediaGallery(juryA, evA.id)],
    ];

    for (const [label, fn] of crossEventChecks) {
      const err = await errCode(fn());
      expect(["not_found", "forbidden"], `expected denied for ${label}`).toContain(err?.code);
    }

    // Cron ucu yetkisiz istekte 401/503 döner
    const reqNoAuth = new Request("http://localhost:3000/api/cron/cleanup");
    const cronRes = assertCronRequest(reqNoAuth);
    expect([401, 503]).toContain(cronRes?.status);
  });

  it("arşivlenmiş etkinlikte yazma işlemleri conflict ile engellenir; sertifika iptali hariç tüm yazmalar kilitlidir", async () => {
    const admin = await actorOf((await makeUser("admin-lock@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("arsiv-kilit-2026");
    const orgU = await makeUser("org-lock@example.edu.tr", { fullName: "Org Kilit" });
    const partU = await makeUser("part-lock@example.edu.tr", { fullName: "Part Kilit" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    await grant(admin.userId, partU.id, ev.id, "participant");
    const [org] = await Promise.all([actorOf(orgU.id)]);

    const sess = await createTrainingSession(org, ev.id, {
      title: "Kilit öncesi oturum",
      startsAt: "2026-06-01T10:00:00Z",
      endsAt: "2026-06-01T11:00:00Z",
    });

    // Etkinliği arşive al
    await archiveEvent(org, ev.id);

    const writeAttempts: Array<[string, () => Promise<unknown>]> = [
      ["updateEvent", () => updateEvent(org, ev.id, { name: "Bozma", year: 2026, kind: "both", status: "published", tagline: "", description: "", rules: "", applicationDeadline: "2026-05-01T00:00:00Z", startsAt: "2026-06-01T00:00:00Z", endsAt: "2026-06-05T00:00:00Z" })],
      ["updateSettings", () => updateSettings(org, ev.id, { "quota.programmer": 99 })],
      ["updateTheme", () => updateTheme(org, ev.id, { palette: "retro", font: "mono", homeLayout: "classic", heroTitle: "", logoUrl: "", coverUrl: "", backgroundUrl: "" })],
      ["createTrainingSession", () => createTrainingSession(org, ev.id, { title: "Yeni", startsAt: "2026-06-02T10:00:00Z", endsAt: "2026-06-02T11:00:00Z" })],
      ["recordManualAttendance", () => recordManualAttendance(org, ev.id, sess.id, { userId: partU.id, status: "present" })],
      ["previewTeamFormation", () => previewTeamFormation(org, ev.id, { seed: 1 })],
      ["setJamTheme", () => setJamTheme(org, ev.id, { theme: "Yeni Tema", revealAt: "2026-06-02T10:00:00Z" })],
      ["setJuryCriteria", () => setJuryCriteria(org, ev.id, [{ key: "fun", label: "Eğlence", weight: 100, minScore: 0, maxScore: 10 }])],
      ["createAlbum", () => createAlbum(org, ev.id, { title: "Sonradan Albüm", visibility: "members" })],
      ["addSponsorContribution", () => addSponsorContribution(org, ev.id, { sponsorName: "Geç Sponsor", kind: "cash", amountKurus: 1000, status: "received" })],
    ];

    for (const [label, fn] of writeAttempts) {
      const err = await errCode(fn());
      expect(err?.code, `expected conflict for archived ${label}`).toBe("conflict");
    }

    // Sertifika düzenleme (sonradan eksik belge veya iptal ihtiyacı için) hâlâ çalışır
    const cert = await issueCertificate(org, ev.id, { userId: partU.id, kind: "participant", skipEligibilityCheck: true });
    expect(cert.status).toBe("valid");
  });

  it("bakım cron'u: süresi dolmuş oturum/jeton/rate_limit temizlenir ve transkript saklama süresi dolunca depodan silinir", async () => {
    const admin = await actorOf((await makeUser("admin-cron@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("retention-2026");
    const orgU = await makeUser("org-cron@example.edu.tr", { fullName: "Org Cron" });
    const stuU = await makeUser("stu-cron@example.edu.tr", { fullName: "Öğrenci Cron" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    const org = await actorOf(orgU.id);

    // 1) Auth temizliği: 1 eski + 1 aktif oturum, jeton ve rate limit ekle
    const now = new Date("2026-09-01T12:00:00Z");
    const oldTime = new Date("2026-08-01T12:00:00Z");
    const futureTime = new Date("2026-09-10T12:00:00Z");

    await db().insert(sessions).values([
      { userId: stuU.id, tokenHash: "a".repeat(64), expiresAt: oldTime },
      { userId: stuU.id, tokenHash: "b".repeat(64), expiresAt: futureTime },
    ]);
    await db().insert(oneTimeTokens).values([
      { userId: stuU.id, purpose: "activation", tokenHash: "c".repeat(64), expiresAt: oldTime },
      { userId: stuU.id, purpose: "activation", tokenHash: "d".repeat(64), expiresAt: futureTime },
    ]);
    await db().insert(rateLimits).values([
      { key: "rl-old", windowStart: oldTime, count: 5 },
      { key: "rl-fresh", windowStart: new Date("2026-09-01T11:30:00Z"), count: 1 },
    ]);

    const cleaned = await cleanupExpiredAuthRecords(new FakeClock(now));
    expect(cleaned.sessionsDeleted).toBeGreaterThanOrEqual(1);
    expect(cleaned.tokensDeleted).toBeGreaterThanOrEqual(1);
    expect(cleaned.rateLimitsDeleted).toBeGreaterThanOrEqual(1);

    // Aktif kayıtlar korunur
    const activeSess = await db().select().from(sessions).where(eq(sessions.tokenHash, "b".repeat(64)));
    const activeTok = await db().select().from(oneTimeTokens).where(eq(oneTimeTokens.tokenHash, "d".repeat(64)));
    const activeRl = await db().select().from(rateLimits).where(eq(rateLimits.key, "rl-fresh"));
    expect(activeSess).toHaveLength(1);
    expect(activeTok).toHaveLength(1);
    expect(activeRl).toHaveLength(1);

    // 2) Transkript saklama politikası (30 gün)
    const fac = await makeFaculty();
    const fileId = await uploadFor(stuU.id, ev.id, storage);
    await submitApplication(
      await actorOf(stuU.id),
      ev.id,
      formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: fileId }, { studentNo: "202499111" }),
      clockMid(),
    );
    await updateSettings(org, ev.id, { "application.retention_days": 30 });
    const archiveClock = new FakeClock(new Date("2026-07-01T00:00:00Z"));
    await archiveEvent(org, ev.id, archiveClock);

    // 15 gün sonra: henüz saklama süresi dolmadı → silinmez
    const earlyRes = await purgeExpiredTranscripts({ clock: new FakeClock(new Date("2026-07-16T00:00:00Z")), storage });
    expect(earlyRes.purgedFiles).toBe(0);

    // 35 gün sonra: saklama süresi doldu → depodan silinir ve deletedAt dolar
    const lateRes = await purgeExpiredTranscripts({ clock: new FakeClock(new Date("2026-08-05T00:00:00Z")), storage });
    expect(lateRes.purgedFiles).toBe(1);
    const [fRow] = await db().select().from(files).where(eq(files.id, fileId));
    expect(fRow?.deletedAt).not.toBeNull();
  });
});
