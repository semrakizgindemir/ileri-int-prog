import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { submitApplication } from "@/modules/applications/service";
import { notifyLowAttendanceParticipants, recordManualAttendance } from "@/modules/attendance/service";
import { listAuditLogs } from "@/modules/audit/service";
import { addInventoryItem, addSponsorContribution, getBudgetReport, updateInventoryItem, updateSponsorStatus } from "@/modules/budget/service";
import { issueBulkCertificates } from "@/modules/certificates/service";
import { updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { closeSupportRequest, createSupportRequest, createTeamTask, deleteTeamTask, listAllTeamProgress, answerSupportRequest } from "@/modules/jam/service";
import {
  approveJuryEvaluation,
  assignJurorToGame,
  configureResultsAndVoting,
  getJudgingSetup,
  listFeedbackForTeamGame,
  removeJurorAssignment,
  saveJuryDraftScores,
  setJuryCriteria,
} from "@/modules/judging/service";
import { addMediaItem, createAlbum, listEventMediaGallery, reportMediaItem } from "@/modules/media/service";
import { listMyNotifications } from "@/modules/notifications/announcements";
import { enqueueEmail, listEmailOutbox, retryEmailOutboxItem } from "@/modules/notifications/service";
import { buildZipBuffer } from "@/modules/submissions/html5-zip";
import { signGamePreviewToken } from "@/modules/submissions/preview-token";
import { finalizeGameVersion, readPreviewGameAsset, uploadHtml5Version, upsertGame } from "@/modules/submissions/service";
import { applyTeamFormation, getMyActiveTeam, listTeamChanges, moveTeamMember, previewTeamFormation } from "@/modules/teams/service";
import {
  addTrainingMaterial,
  assignSessionInstructor,
  createTrainingSession,
  deleteTrainingMaterial,
  listTrainingSessionsDetailed,
  removeSessionInstructor,
  updateTrainingSession,
} from "@/modules/training/service";
import { clockMid, formFor, makeFaculty, makeOpenEvent, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
  __setStorageForTests(storage);
});
afterEach(() => {
  __setStorageForTests(undefined);
});

describe("UX & Operasyon İyileştirmeleri (P0 + P1 + P2)", () => {
  it("yayın öncesi HTML5 önizleme, jüri atama kaldırma koruması, sonuç sonrası geri bildirim ve takım ilerleme özeti çalışır", async () => {
    const admin = await actorOf((await makeUser("admin-ux1@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("ux-jam-2026");
    const orgU = await makeUser("org-ux1@example.edu.tr", { fullName: "Org UX" });
    const jury1U = await makeUser("jury1-ux1@example.edu.tr", { fullName: "Jüri Bir" });
    const jury2U = await makeUser("jury2-ux1@example.edu.tr", { fullName: "Jüri İki" });
    const outsiderU = await makeUser("outsider-ux1@example.edu.tr", { fullName: "Dışarıdan" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    await grant(admin.userId, jury1U.id, ev.id, "jury");
    await grant(admin.userId, jury2U.id, ev.id, "jury");
    const [org, jury1, outsider] = await Promise.all([actorOf(orgU.id), actorOf(jury1U.id), actorOf(outsiderU.id)]);

    const fac = await makeFaculty();
    const mkPart = async (email: string, studentNo: string, category: "programmer" | "designer") => {
      const u = await makeUser(email, { fullName: `Katılımcı ${studentNo}` });
      const fileId = await uploadFor(u.id, ev.id, storage);
      await submitApplication(await actorOf(u.id), ev.id, formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: fileId }, { studentNo, category }), clockMid());
      await grant(admin.userId, u.id, ev.id, "participant");
      return { u, actor: await actorOf(u.id) };
    };

    const p1 = await mkPart("p1-ux1@example.edu.tr", "202491001", "programmer");
    await mkPart("d1-ux1@example.edu.tr", "202491002", "designer");
    const p2 = await mkPart("p2-ux1@example.edu.tr", "202491003", "programmer");
    await mkPart("d2-ux1@example.edu.tr", "202491004", "designer");

    await updateSettings(admin, ev.id, { "teams.size": 2, "teams.min_designers": 1, "teams.min_programmers": 1 });
    const run = await previewTeamFormation(org, ev.id, { seed: 42 });
    const createdTeams = await applyTeamFormation(org, ev.id, run.id);
    const myTeam = await getMyActiveTeam(p1.actor, ev.id);
    expect(myTeam).not.toBeNull();

    // Üye taşıma + değişiklik geçmişi
    const otherTeam = createdTeams.find((t) => t.id !== myTeam!.team.id)!;
    await moveTeamMember(org, ev.id, { userId: p2.u.id, toTeamId: myTeam!.team.id, reason: "Dengeleme için taşındı" });
    const changes = await listTeamChanges(org, ev.id);
    expect(changes.some((c) => c.type === "moved" && (c.reason?.includes("Dengeleme") ?? false))).toBe(true);
    expect(otherTeam.id).toBeTruthy();

    // Görev oluşturma + silme + destek kapatma
    const task = await createTeamTask(p1.actor, ev.id, myTeam!.team.id, { title: "Silinecek görev", assigneeId: p1.u.id });
    await deleteTeamTask(p1.actor, ev.id, myTeam!.team.id, task.id);
    const sup = await createSupportRequest(p1.actor, ev.id, myTeam!.team.id, { category: "technical", subject: "Build hatası", body: "WebGL çıktısı açılmıyor." });
    await answerSupportRequest(org, ev.id, sup.id, "Sıkıştırmayı kapatın.");
    const closed = await closeSupportRequest(org, ev.id, sup.id);
    expect(closed.status).toBe("closed");

    // HTML5 oyunu yükle ve kesinleştir (henüz published DEĞİL — status: submitted)
    const game = await upsertGame(p1.actor, ev.id, myTeam!.team.id, { title: "Önizleme Oyunu", description: "Yayın öncesi test oyunu açıklaması." });
    const zip = buildZipBuffer([
      { name: "index.html", data: "<!doctype html><h1>Merhaba Preview</h1>" },
      { name: "app.js", data: "console.log('ok');" },
    ]);
    const clock = new FakeClock(new Date("2026-05-10T10:00:00Z"));
    const ver = await uploadHtml5Version(p1.actor, ev.id, myTeam!.team.id, { zipData: zip, notes: "v1" }, clock, storage);
    await finalizeGameVersion(p1.actor, ev.id, myTeam!.team.id, ver.id, clock);

    // Organizatör tüm takım ilerlemesini görür
    const progress = await listAllTeamProgress(org, ev.id);
    const teamRow = progress.find((t) => t.teamId === myTeam!.team.id);
    expect(teamRow?.gameTitle).toBe("Önizleme Oyunu");
    expect(teamRow?.hasFinalVersion).toBe(true);

    // Yayın öncesi önizleme: geçerli imzalı jetonla `submitted` sürüm okunur; sahte jeton / traversal → null
    const previewTok = signGamePreviewToken(ver.id, 600, clock);
    const asset = await readPreviewGameAsset(ver.id, previewTok, "index.html", storage, clock);
    expect(asset?.data.toString("utf8")).toContain("Merhaba Preview");
    expect(await readPreviewGameAsset(ver.id, "sahte.jeton", "index.html", storage, clock)).toBeNull();
    expect(await readPreviewGameAsset(ver.id, previewTok, "../gizli.txt", storage, clock)).toBeNull();

    // Jüri kriterleri + atama + atama kaldırma koruması
    const crits = await setJuryCriteria(org, ev.id, [{ key: "fun", label: "Eğlence", weight: 100, minScore: 0, maxScore: 10 }]);
    const a1 = await assignJurorToGame(org, ev.id, { jurorId: jury1U.id, gameId: game.id });
    const a2 = await assignJurorToGame(org, ev.id, { jurorId: jury2U.id, gameId: game.id });

    // Onaylanmamış a2 kaldırılabilir
    await removeJurorAssignment(org, ev.id, a2!.id);

    // jury1 değerlendirir ve onaylar → artık kaldırılamaz (conflict)
    await saveJuryDraftScores(jury1, ev.id, game.id, { scores: { [crits[0]!.id]: 9 }, feedback: "Harika akış ve çok keyifli kontroller!" });
    await approveJuryEvaluation(jury1, ev.id, game.id);
    expect((await code(removeJurorAssignment(org, ev.id, a1!.id)))?.code).toBe("conflict");

    // Organizatör setup içinde evaluations ilerleme verisi gelir
    const setup = await getJudgingSetup(org, ev.id);
    expect(setup.evaluations).toHaveLength(1);
    expect(setup.evaluations[0]!.status).toBe("approved");

    // Sonuçlar açıklanmadan önce takım geri bildirimi göremez; yayınlanınca anonim geri bildirim açılır; yabancıya hep boş
    expect(await listFeedbackForTeamGame(p1.actor, ev.id, game.id)).toEqual([]);
    await configureResultsAndVoting(org, ev.id, { resultsPublished: true });
    const feedbacks = await listFeedbackForTeamGame(p1.actor, ev.id, game.id);
    expect(feedbacks).toEqual([{ feedback: "Harika akış ve çok keyifli kontroller!" }]);
    expect(await listFeedbackForTeamGame(outsider, ev.id, game.id)).toEqual([]);
  });

  it("denetim günlüğü, e-posta kuyruğu, devamsızlık uyarısı, eğitim/bütçe güncelleme, toplu sertifika ve medya bildirim detayı çalışır", async () => {
    const admin = await actorOf((await makeUser("admin-ux2@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("ux-ops-2026");
    const orgU = await makeUser("org-ux2@example.edu.tr", { fullName: "Org Ops" });
    const instU = await makeUser("inst-ux2@example.edu.tr", { fullName: "Eğitmen Ops" });
    const part1U = await makeUser("part1-ux2@example.edu.tr", { fullName: "Katılımcı Bir" });
    const part2U = await makeUser("part2-ux2@example.edu.tr", { fullName: "Katılımcı İki" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    await grant(admin.userId, instU.id, ev.id, "instructor");
    await grant(admin.userId, part1U.id, ev.id, "participant");
    await grant(admin.userId, part2U.id, ev.id, "participant");
    const [org, inst, part1] = await Promise.all([actorOf(orgU.id), actorOf(instU.id), actorOf(part1U.id)]);

    // 1) Eğitim oturumu güncelleme, eğitmen çıkarma, materyal silme
    const sess = await createTrainingSession(org, ev.id, {
      title: "İlk Başlık",
      startsAt: "2026-05-01T10:00:00Z",
      endsAt: "2026-05-01T12:00:00Z",
    });
    await updateTrainingSession(org, ev.id, sess.id, {
      title: "Güncel Başlık",
      location: "Salon B",
      startsAt: "2026-05-01T10:00:00Z",
      endsAt: "2026-05-01T11:30:00Z",
    });
    await assignSessionInstructor(org, ev.id, sess.id, { userId: instU.id, role: "instructor" });
    await removeSessionInstructor(org, ev.id, sess.id, instU.id);
    const mat = await addTrainingMaterial(inst, ev.id, sess.id, { title: "Silinecek Slayt", kind: "link", url: "https://example.org/slide" });
    await deleteTrainingMaterial(inst, ev.id, sess.id, mat.id);
    const detailed = await listTrainingSessionsDetailed(org, ev.id);
    expect(detailed[0]!.title).toBe("Güncel Başlık");
    expect(detailed[0]!.instructors).toHaveLength(0);
    expect(detailed[0]!.materials).toHaveLength(0);

    // 2) Devamsızlık risk uyarısı (günde 1 kez idempotent)
    await recordManualAttendance(org, ev.id, sess.id, { userId: part1U.id, status: "absent", note: "Gelmedi" });
    await recordManualAttendance(org, ev.id, sess.id, { userId: part2U.id, status: "present", note: "Katıldı" });
    const warnClock = new FakeClock(new Date("2026-05-02T09:00:00Z"));
    const w1 = await notifyLowAttendanceParticipants(org, ev.id, warnClock);
    expect(w1.totalAtRisk).toBe(1);
    expect(w1.notified).toBe(1);
    const w2 = await notifyLowAttendanceParticipants(org, ev.id, warnClock);
    expect(w2.notified).toBe(0); // aynı gün çift bildirim gitmez
    const p1Notifs = await listMyNotifications(part1);
    expect(p1Notifs.some((n) => n.kind === "reminder")).toBe(true);

    // 3) Toplu sertifika düzenleme: part2 uygun (devam %100), part1 koşul dışı (%0); 2. çalışmada tekrar üretmez
    await updateSettings(admin, ev.id, { "certificate.require_submission": 0 });
    const b1 = await issueBulkCertificates(org, ev.id, "participant");
    expect(b1.issued).toBe(1);
    expect(b1.ineligible).toBe(1);
    const b2 = await issueBulkCertificates(org, ev.id, "participant");
    expect(b2.issued).toBe(0);
    expect(b2.skipped).toBe(1);

    // 4) Bütçe: sponsor durumu + envanter güncelleme
    const sp = await addSponsorContribution(org, ev.id, { sponsorName: "Tekno AŞ", kind: "cash", amountKurus: 500_000, status: "promised" });
    const inv = await addInventoryItem(org, ev.id, { name: "Kablo", quantity: 2, unitCostKurus: 10_000, owner: "Depo" });
    expect((await getBudgetReport(org, ev.id)).sponsorIncomeKurus).toBe(0);
    await updateSponsorStatus(org, ev.id, sp.id, "received");
    await updateInventoryItem(org, ev.id, inv.id, { quantity: 5, owner: "Teknik Ekip" });
    const rep = await getBudgetReport(org, ev.id);
    expect(rep.sponsorIncomeKurus).toBe(500_000);
    expect(rep.inventoryValueKurus).toBe(50_000);

    // 5) Medya moderatör rapor ayrıntıları
    const alb = await createAlbum(org, ev.id, { title: "Genel", visibility: "public" });
    const photo = await addMediaItem(part1, ev.id, { albumId: alb.id, imageUrl: "https://example.org/p.png", caption: "Foto" });
    await reportMediaItem(part1, ev.id, photo.id, "privacy", "İzinsiz yüz görünüyor");
    const modGal = await listEventMediaGallery(org, ev.id);
    expect(modGal.items[0]!.reports).toHaveLength(1);
    expect(modGal.items[0]!.reports[0]!.reason).toBe("privacy");
    expect(modGal.items[0]!.reports[0]!.note).toBe("İzinsiz yüz görünüyor");
    const partGal = await listEventMediaGallery(part1, ev.id);
    expect(partGal.items[0]!.reports).toHaveLength(0);

    // 6) Denetim günlüğü ve e-posta kuyruğu yetkilendirme
    expect((await code(listAuditLogs(org)))?.code).toBe("forbidden"); // global yalnız sistem yöneticisi
    expect((await code(listAuditLogs(part1, { eventId: ev.id })))?.code).toBe("not_found");
    const evLogs = await listAuditLogs(org, { eventId: ev.id, limit: 20 });
    expect(evLogs.length).toBeGreaterThan(0);
    const allLogs = await listAuditLogs(admin, { limit: 20 });
    expect(allLogs.length).toBeGreaterThan(0);

    await enqueueEmail({ to: "test-outbox@example.edu.tr", template: "application_received", payload: { eventName: "UX" } });
    expect((await code(listEmailOutbox(org)))?.code).toBe("forbidden");
    const ob = await listEmailOutbox(admin);
    expect(ob.items.length).toBeGreaterThan(0);
    await retryEmailOutboxItem(admin, ob.items[0]!.id);
  });
});
