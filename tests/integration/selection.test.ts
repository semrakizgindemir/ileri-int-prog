import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { submitApplication } from "@/modules/applications/service";
import { updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import {
  autoAssignSelection,
  createCriterion,
  exportSelectionCsv,
  listApplicationsForReview,
  refreshGithubSnapshot,
  saveEvaluation,
  setManualDecision,
  verifyStudentStatus,
} from "@/modules/selection/service";
import { clockMid, formFor, makeFaculty, makeOpenEvent, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => { __setStorageForTests(undefined); });

async function setupEvent() {
  const admin = await actorOf((await makeUser("admin-sel@example.edu.tr", { admin: true })).id);
  const org1User = await makeUser("org1@example.edu.tr", { fullName: "Org Bir" });
  const org2User = await makeUser("org2@example.edu.tr", { fullName: "Org İki" });
  const ev = await makeOpenEvent("secim-2026");
  await grant(admin.userId, org1User.id, ev.id, "organizer");
  await grant(admin.userId, org2User.id, ev.id, "organizer");
  const org1 = await actorOf(org1User.id);
  const org2 = await actorOf(org2User.id);
  const fac = await makeFaculty();
  const c1 = await createCriterion(org1, ev.id, { name: "Teknik", weight: 60, maxScore: 100 });
  const c2 = await createCriterion(org1, ev.id, { name: "Motivasyon", weight: 40, maxScore: 100 });
  return { admin, org1, org2, ev, fac, c1, c2, clock: clockMid() };
}

async function applyStudent(
  evId: string,
  fac: Awaited<ReturnType<typeof makeFaculty>>,
  email: string,
  over: Record<string, unknown>,
  clock = clockMid(),
) {
  const u = await makeUser(email, { fullName: String(over.fullName ?? "Öğrenci") });
  const actor = await actorOf(u.id);
  const fileId = await uploadFor(u.id, evId, storage);
  const app = await submitApplication(actor, evId, formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: fileId }, over), clock);
  return { u, actor, app };
}

describe("aday değerlendirme ve seçim (PDF 04)", () => {
  it("bağımsız organizatör puanları + özel notlar + transkript doğrulaması + yetki sınırı (IDOR 404)", async () => {
    const { org1, org2, ev, fac, c1, c2 } = await setupEvent();
    const { app, actor: applicant } = await applyStudent(ev.id, fac, "aday1@example.edu.tr", { fullName: "Aday Bir", studentNo: "202410001" });

    // Aday veya başka etkinlik organizatörü listeyi göremez (404)
    expect((await code(listApplicationsForReview(applicant, ev.id)))?.code).toBe("not_found");

    await verifyStudentStatus(org1, ev.id, app.id, { studentStatus: "verified" });
    await saveEvaluation(org1, ev.id, app.id, { scores: { [c1.id]: 80, [c2.id]: 50 }, privateNote: "Org1 gizli not" }); // 68
    await saveEvaluation(org2, ev.id, app.id, { scores: { [c1.id]: 90, [c2.id]: 90 }, privateNote: "Org2 gizli not" }); // 90

    const list = await listApplicationsForReview(org1, ev.id);
    expect(list).toHaveLength(1);
    expect(list[0]!.studentStatus).toBe("verified");
    expect(list[0]!.evaluationCount).toBe(2);
    expect(list[0]!.score.evaluatorAvg).toBe(79);
    expect(list[0]!.myEvaluation?.privateNote).toBe("Org1 gizli not");
  });

  it("kabul 03: önceki etkinlikte reddedilen aday tanınır ve önceliklendirilir", async () => {
    const { admin, org1, ev, fac, c1, c2, clock } = await setupEvent();
    // Önceki etkinlikte reddedilmiş aday
    const oldEv = await makeOpenEvent("eski-jam-2025");
    await grant(admin.userId, org1.userId, oldEv.id, "organizer");
    const { u: prevUser, app: oldApp } = await applyStudent(oldEv.id, fac, "onceden-ret@example.edu.tr", { fullName: "Eski Aday", studentNo: "202300001", grade: "1" }, clock);
    await setManualDecision(await actorOf(org1.userId), oldEv.id, oldApp.id, { decision: "rejected", reason: "Kontenjan yetersizliği nedeniyle ret" });

    // Yeni etkinlikte aynı aday ve eşit puanlı yeni aday
    const prevFile = await uploadFor(prevUser.id, ev.id, storage);
    const returningApp = await submitApplication(
      await actorOf(prevUser.id),
      ev.id,
      formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: prevFile }, { fullName: "Eski Aday", studentNo: "202300001", grade: "1" }),
      clock,
    );
    const { app: newApp } = await applyStudent(ev.id, fac, "yeni-aday@example.edu.tr", { fullName: "Yeni Aday", studentNo: "202400002", grade: "1" }, clock);

    // İkisine de aynı değerlendirici puanı (60)
    await saveEvaluation(org1, ev.id, returningApp.id, { scores: { [c1.id]: 60, [c2.id]: 60 }, privateNote: "" });
    await saveEvaluation(org1, ev.id, newApp.id, { scores: { [c1.id]: 60, [c2.id]: 60 }, privateNote: "" });

    await updateSettings(admin, ev.id, { "quota.programmer": 1, "selection.min_score": 50, "selection.priority_prev_rejected_bonus": 10 });

    const ranked = await listApplicationsForReview(org1, ev.id);
    expect(ranked[0]!.id).toBe(returningApp.id);
    expect(ranked[0]!.hasPreviousRejection).toBe(true);
    expect(ranked[0]!.score.prevRejectedBonus).toBe(10);
    expect(ranked[0]!.score.finalScore).toBe(70);
    expect(ranked[1]!.id).toBe(newApp.id);
    expect(ranked[1]!.hasPreviousRejection).toBe(false);
    expect(ranked[1]!.score.finalScore).toBe(60);

    const res = await autoAssignSelection(org1, ev.id);
    expect(res).toEqual({ accepted: 1, waitlisted: 1, rejected: 0 });
    const after = await listApplicationsForReview(org1, ev.id);
    expect(after.find((a) => a.id === returningApp.id)?.status).toBe("accepted");
    expect(after.find((a) => a.id === newApp.id)?.status).toBe("waitlisted");
  });

  it("kabul 21: GitHub API kesintisinde sistem çalışmaya devam eder; hata kaydedilir ve akış düşmez", async () => {
    const { org1, ev, fac, c1, c2 } = await setupEvent();
    const { app } = await applyStudent(ev.id, fac, "gh-aday@example.edu.tr", { fullName: "GH Aday", studentNo: "202400099", githubUsername: "octocat" });
    await saveEvaluation(org1, ev.id, app.id, { scores: { [c1.id]: 80, [c2.id]: 80 }, privateNote: "" });

    const failingFetch = async () => { throw new Error("ECONNREFUSED"); };
    const snapErr = await refreshGithubSnapshot(org1, ev.id, app.id, { fetchFn: failingFetch, timeoutMs: 500 });
    expect(snapErr.status).toBe("error");
    expect(snapErr.errorMessage).toContain("ECONNREFUSED");

    // Değerlendirme listesi ve otomatik seçim sorunsuz çalışır
    const list = await listApplicationsForReview(org1, ev.id);
    expect(list[0]!.github?.status).toBe("error");
    expect(list[0]!.score.finalScore).toBeGreaterThanOrEqual(80);
    await expect(autoAssignSelection(org1, ev.id)).resolves.toMatchObject({ accepted: 1 });

    // API düzeldiğinde yeniden çekilebilir (yıldızsız, aktiflik/dil/yaş/README temelli)
    const okFetch = async (url: string) => {
      if (url.includes("/readme")) return new Response("ok", { status: 200 });
      if (url.includes("/repos")) {
        return new Response(
          JSON.stringify([{ name: "game-proto", language: "TypeScript", fork: false, archived: false, pushed_at: new Date().toISOString() }]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ public_repos: 6, created_at: "2024-01-01T00:00:00Z" }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const snapOk = await refreshGithubSnapshot(org1, ev.id, app.id, { fetchFn: okFetch });
    expect(snapOk.status).toBe("ok");
    expect(snapOk.computedScore).toBeGreaterThan(0);
    expect(snapOk.topLanguages).toEqual(["TypeScript"]);
  });

  it("gerekçeli manuel seçim: gerekçesiz reddedilir (servis + DB CHECK); otomatik atama manuel kararı korur; CSV güvenli", async () => {
    const { admin, org1, ev, fac, c1, c2 } = await setupEvent();
    const { app: a1 } = await applyStudent(ev.id, fac, "m1@example.edu.tr", { fullName: "=SUM(A1)", studentNo: "202400101" });
    const { app: a2 } = await applyStudent(ev.id, fac, "m2@example.edu.tr", { fullName: "Normal Aday", studentNo: "202400102" });
    await saveEvaluation(org1, ev.id, a1.id, { scores: { [c1.id]: 40, [c2.id]: 40 }, privateNote: "" });
    await saveEvaluation(org1, ev.id, a2.id, { scores: { [c1.id]: 90, [c2.id]: 90 }, privateNote: "" });

    // Gerekçesiz manuel karar reddedilir
    expect((await code(setManualDecision(org1, ev.id, a1.id, { decision: "accepted", reason: "kısa" })))?.code).toBe("validation");
    // DB kısıtı da gerekçesiz manuel kararı engeller
    await expect(
      db().execute(sql`insert into selection_decisions (application_id, event_id, decision, is_manual, reason, decided_by)
        values (${a1.id}, ${ev.id}, 'accepted', true, null, ${org1.userId})`),
    ).rejects.toThrow();

    // Gerekçeli manuel kabul
    await setManualDecision(org1, ev.id, a1.id, { decision: "accepted", reason: "Özel oyun prototipi değerlendirmesiyle kabul edildi." });
    await updateSettings(admin, ev.id, { "quota.programmer": 1, "selection.min_score": 50 });

    // Otomatik atama manuel kabulü korur ve kalan kontenjan 0 olduğu için a2'yi yedeğe alır
    await autoAssignSelection(org1, ev.id);
    const list = await listApplicationsForReview(org1, ev.id);
    expect(list.find((x) => x.id === a1.id)?.status).toBe("accepted");
    expect(list.find((x) => x.id === a2.id)?.status).toBe("waitlisted");

    // CSV dışa aktarma formül enjeksiyonunu temizler
    const csv = await exportSelectionCsv(org1, ev.id);
    expect(csv).toContain("\"'=SUM(A1)\"");
  });

  it("uzatmalı öğrenci varsayılan kuralda elenir; değerlendirici kendi puanını vermeden başkasınınkini göremez", async () => {
    const { org1, org2, ev, fac, c1, c2 } = await setupEvent();
    const { app: extApp } = await applyStudent(ev.id, fac, "uzatmali@example.edu.tr", { fullName: "Uzatmalı Aday", studentNo: "202000501", grade: "5" });

    // org1 puanlar; org2 henüz puanlamadığı için evaluations listesi boş döner (bağımsız puanlama gizliliği)
    await saveEvaluation(org1, ev.id, extApp.id, { scores: { [c1.id]: 95, [c2.id]: 95 }, privateNote: "Gizli" });
    const org2View = await listApplicationsForReview(org2, ev.id);
    expect(org2View[0]!.evaluations).toHaveLength(0);

    // Varsayılan selection.extended_rule = 'exclude' olduğundan grade=5 otomatik elenir
    const res = await autoAssignSelection(org1, ev.id);
    expect(res).toEqual({ accepted: 0, waitlisted: 0, rejected: 1 });
  });
});
