import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { submitApplication } from "@/modules/applications/service";
import { archiveEvent, getArchivedEventDetail, listArchivedEvents } from "@/modules/archive/service";
import { addInventoryItem, addSponsorContribution, getBudgetReport, recordExpense, voidExpense } from "@/modules/budget/service";
import { downloadCertificatePdf, issueCertificate, revokeCertificate, verifyCertificateByCode } from "@/modules/certificates/service";
import { updateTheme } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { addMediaItem, createAlbum, likeMediaItem, listPublicLiveWall, moderateMediaItem } from "@/modules/media/service";
import { createAnnouncement, dispatchDueAnnouncements, listMyNotifications, markNotificationRead } from "@/modules/notifications/announcements";
import { upsertPayrollEntry } from "@/modules/payroll/service";
import { compareEventReports, exportEventReportCsv, getEventReport } from "@/modules/reports/service";
import { createTrainingSession } from "@/modules/training/service";
import { clockMid, formFor, makeFaculty, makeOpenEvent, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => { __setStorageForTests(undefined); });

describe("Faz 7 & Faz 8 — Duyuru, Sertifika (kabul 22), Medya, Bütçe, Arşiv (kabul 20) ve Raporlar", () => {
  it("kabul 22: sertifika QR doğrulaması geçerlidir; iptal edilen belge ANINDA geçersiz görünür ve PDF damgalanır", async () => {
    const admin = await actorOf((await makeUser("admin-c@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("sertifika-2026");
    const orgU = await makeUser("org-c@example.edu.tr", { fullName: "Org Sertifika" });
    const partU = await makeUser("part-c@example.edu.tr", { fullName: "Ayşe Yılmaz" });
    const otherU = await makeUser("other-c@example.edu.tr", { fullName: "Yabancı Kişi" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    await grant(admin.userId, partU.id, ev.id, "participant");
    const [org, part, other] = await Promise.all([actorOf(orgU.id), actorOf(partU.id), actorOf(otherU.id)]);

    const cert = await issueCertificate(org, ev.id, { userId: partU.id, kind: "participant" });
    expect(cert.verifyCode.length).toBeGreaterThanOrEqual(20);

    // Geçerli doğrulama + PDF
    const okVerify = await verifyCertificateByCode(cert.verifyCode);
    expect(okVerify?.valid).toBe(true);
    expect(okVerify?.snapshot.fullName).toBe("Ayşe Yılmaz");

    const { pdf } = await downloadCertificatePdf(part, cert.id);
    expect(pdf.toString("utf8").startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.toString("utf8")).toContain(cert.serial);
    expect(pdf.toString("utf8")).not.toContain("GECERSIZ");

    // Başkasının PDF'ine ve yetkisiz iptale 404
    expect((await code(downloadCertificatePdf(other, cert.id)))?.code).toBe("not_found");
    expect((await code(revokeCertificate(part, ev.id, cert.id, "Yetkisiz deneme")))?.code).toBe("not_found");

    // Kabul 22: İptal → doğrulama hemen valid=false, PDF'te GECERSIZ damgası
    await revokeCertificate(org, ev.id, cert.id, "Kural ihlali nedeniyle iptal edildi");
    const revVerify = await verifyCertificateByCode(cert.verifyCode);
    expect(revVerify?.valid).toBe(false);
    expect(revVerify?.status).toBe("revoked");

    const { pdf: revPdf } = await downloadCertificatePdf(part, cert.id);
    expect(revPdf.toString("latin1")).toContain("GE\u00c7ERS\u00ddZ / \u00ddPTAL ED\u00ddLD\u00dd"); // Windows-1254
    expect(await verifyCertificateByCode("gecersiz-kod-1234567890")).toBeNull();
  });

  it("kabul 20: arşivlenen etkinliğin teması sabitlenir, yeni tema eski etkinliği etkilemez ve kişisel veri sızmaz", async () => {
    const admin = await actorOf((await makeUser("admin-a@example.edu.tr", { admin: true })).id);
    const evA = await makeOpenEvent("arsiv-eski-2025");
    const evB = await makeOpenEvent("arsiv-yeni-2026");
    const orgU = await makeUser("org-a@example.edu.tr", { fullName: "Org Arşiv" });
    const stuU = await makeUser("gizli-ogrenci@example.edu.tr", { fullName: "Gizli Öğrenci" });
    await grant(admin.userId, orgU.id, evA.id, "organizer");
    await grant(admin.userId, orgU.id, evB.id, "organizer");
    const org = await actorOf(orgU.id);

    // Öğrenci hassas verilerle başvurur
    const fac = await makeFaculty();
    const fileId = await uploadFor(stuU.id, evA.id, storage);
    await submitApplication(
      await actorOf(stuU.id),
      evA.id,
      formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: fileId }, { studentNo: "202599887", phone: "5551234567" }),
      clockMid(),
    );

    // evA temasını retro yapıp arşive al
    await updateTheme(org, evA.id, { palette: "retro", font: "mono", homeLayout: "compact", heroTitle: "2025 Retro Jam", logoUrl: "", coverUrl: "", backgroundUrl: "" });
    await archiveEvent(org, evA.id);

    // Arşivli etkinliğin teması değiştirilemez; yeni etkinlik evB başka tema alır
    expect((await code(updateTheme(org, evA.id, { palette: "night", font: "pixel", homeLayout: "classic", heroTitle: "Bozma", logoUrl: "", coverUrl: "", backgroundUrl: "" })))?.code).toBe("conflict");
    await updateTheme(org, evB.id, { palette: "night", font: "pixel", homeLayout: "classic", heroTitle: "2026 Night Jam", logoUrl: "", coverUrl: "", backgroundUrl: "" });

    // evA arşiv sayfası retro temasını korur ve HİÇBİR kişisel veri sızdırmaz
    const detail = await getArchivedEventDetail(evA.slug);
    expect(detail?.theme.palette).toBe("retro");
    expect(detail?.theme.heroTitle).toBe("2025 Retro Jam");
    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("202599887");
    expect(serialized).not.toContain("5551234567");
    expect(serialized).not.toContain("gizli-ogrenci@example.edu.tr");

    // Arşiv listesi taslak/yayın değil yalnızca arşivli evA'yı döndürür
    const list = await listArchivedEvents();
    expect(list.map((e) => e.slug)).toEqual([evA.slug]);
  });

  it("duyuru tekilliği, medya moderasyonu, bütçe + payroll entegrasyonu ve yönetim raporları çalışır", async () => {
    const admin = await actorOf((await makeUser("admin-m@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("faz78-2026");
    const orgU = await makeUser("org-m@example.edu.tr", { fullName: "Org Tam" });
    const instU = await makeUser("inst-m@example.edu.tr", { fullName: "Eğitmen Tam" });
    const partU = await makeUser("part-m@example.edu.tr", { fullName: "Katılımcı Tam" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    await grant(admin.userId, instU.id, ev.id, "instructor");
    await grant(admin.userId, partU.id, ev.id, "participant");
    const [org, part] = await Promise.all([actorOf(orgU.id), actorOf(partU.id)]);

    // 1) Duyuru: yalnızca participant rolüne; tekrar dağıtım çift bildirim üretmez
    await createAnnouncement(org, ev.id, { title: "Başlıyoruz", body: "Salona gelin.", audienceRoles: ["participant"] });
    await dispatchDueAnnouncements(ev.id);
    const partNotifs = await listMyNotifications(part);
    expect(partNotifs).toHaveLength(1);
    expect((await code(markNotificationRead(org, partNotifs[0]!.id)))?.code).toBe("not_found");
    await markNotificationRead(part, partNotifs[0]!.id);

    // 2) Medya: herkese açık albüm yalnız organizatör; gizlenen öğe duvardan düşer; çift beğeni tekil
    expect((await code(createAlbum(part, ev.id, { title: "Kaçak", visibility: "public" })))?.code).toBe("forbidden");
    const pubAlbum = await createAlbum(org, ev.id, { title: "Sahne", visibility: "public" });
    const item = await addMediaItem(part, ev.id, { albumId: pubAlbum.id, imageUrl: "https://example.org/photo.jpg", caption: "İlk gün" });
    expect((await likeMediaItem(part, ev.id, item.id)).likes).toBe(1);
    expect((await likeMediaItem(part, ev.id, item.id)).likes).toBe(1);
    expect(await listPublicLiveWall(ev.id)).toHaveLength(1);
    await moderateMediaItem(org, ev.id, item.id, "hidden");
    expect(await listPublicLiveWall(ev.id)).toHaveLength(0);

    // 3) Bütçe + payroll entegrasyonu + void gider
    const sess = await createTrainingSession(org, ev.id, { title: "Oturum", startsAt: "2027-04-01T10:00:00Z", endsAt: "2027-04-01T11:00:00Z" });
    await upsertPayrollEntry(org, ev.id, { sessionId: sess.id, userId: instU.id, role: "instructor", actualMinutes: 60 }); // 500 TL = 50000 kr
    await addSponsorContribution(org, ev.id, { sponsorName: "Tekno AŞ", kind: "cash", amountKurus: 200000, status: "received" });
    const exp1 = await recordExpense(org, ev.id, { amountKurus: 30000, description: "İkram" });
    const exp2 = await recordExpense(org, ev.id, { amountKurus: 10000, description: "Hatalı kayıt" });
    await voidExpense(org, ev.id, exp2.id, "Mükerrer fatura iptali");
    await addInventoryItem(org, ev.id, { name: "Uzatma kablosu", quantity: 10, unitCostKurus: 15000, owner: "Bölüm" });

    expect((await code(getBudgetReport(part, ev.id)))?.code).toBe("not_found");
    const budget = await getBudgetReport(org, ev.id);
    expect(budget.sponsorIncomeKurus).toBe(200000);
    expect(budget.directExpenseKurus).toBe(30000); // exp2 void edildi
    expect(budget.payrollExpenseKurus).toBe(50000);
    expect(budget.totalExpenseKurus).toBe(80000);
    expect(budget.netKurus).toBe(120000);
    expect(budget.inventoryValueKurus).toBe(150000);
    void exp1;

    // 4) Raporlar
    expect((await code(getEventReport(part, ev.id)))?.code).toBe("not_found");
    const rep = await getEventReport(org, ev.id);
    expect(rep.funnel.confirmedParticipants).toBe(1);
    const compared = await compareEventReports(org, [ev.id]);
    expect(compared).toHaveLength(1);
    const csv = await exportEventReportCsv(org, ev.id);
    expect(csv).toContain("Onaylı Katılımcı");
  });
});
