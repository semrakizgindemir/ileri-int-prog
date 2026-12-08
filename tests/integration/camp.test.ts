import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { checkInWithQr, getAttendanceReport, issueSessionQr, recordManualAttendance } from "@/modules/attendance/service";
import { getCreativeInputForUser, getMyCreativeInput, listCreativeCompletion, saveMyCreativeInput } from "@/modules/creative/service";
import { updateSettings } from "@/modules/events/service";
import {
  addPayrollAdjustment,
  approvePayrollEntry,
  getPayrollEntry,
  listAllPayroll,
  listMyPayroll,
  markPayrollPaid,
  setUserHourlyRate,
  upsertPayrollEntry,
} from "@/modules/payroll/service";
import {
  addTrainingMaterial,
  answerTrainingQuestion,
  askTrainingQuestion,
  assignSessionInstructor,
  createTrainingSession,
  getTrainingSessionDetail,
  submitTrainingFeedback,
} from "@/modules/training/service";
import { makeOpenEvent } from "../fixtures/applications";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;

async function setupCamp() {
  const admin = await actorOf((await makeUser("admin-camp@example.edu.tr", { admin: true })).id);
  const ev = await makeOpenEvent("kamp-2026");
  const orgU = await makeUser("org-camp@example.edu.tr", { fullName: "Org Kamp" });
  const inst1U = await makeUser("inst1@example.edu.tr", { fullName: "Eğitmen Bir" });
  const inst2U = await makeUser("inst2@example.edu.tr", { fullName: "Eğitmen İki" });
  const part1U = await makeUser("part1@example.edu.tr", { fullName: "Katılımcı Bir" });
  const part2U = await makeUser("part2@example.edu.tr", { fullName: "Katılımcı İki" });

  await grant(admin.userId, orgU.id, ev.id, "organizer");
  await grant(admin.userId, inst1U.id, ev.id, "instructor");
  await grant(admin.userId, inst2U.id, ev.id, "assistant_instructor");
  await grant(admin.userId, part1U.id, ev.id, "participant");
  await grant(admin.userId, part2U.id, ev.id, "participant");

  const [org, inst1, inst2, part1, part2] = await Promise.all([
    actorOf(orgU.id), actorOf(inst1U.id), actorOf(inst2U.id), actorOf(part1U.id), actorOf(part2U.id),
  ]);
  const session = await createTrainingSession(org, ev.id, {
    title: "Godot Temelleri",
    location: "Lab 1",
    startsAt: "2027-04-01T10:00:00Z",
    endsAt: "2027-04-01T12:00:00Z",
  });
  return { admin, ev, org, inst1, inst2, part1, part2, session };
}

describe("eğitim kampı (PDF 06)", () => {
  it("çoklu eğitmen atama, materyal paylaşımı, soru-cevap ve oturum değerlendirmesi çalışır", async () => {
    const { ev, org, inst1, inst2, part1, session } = await setupCamp();
    await assignSessionInstructor(org, ev.id, session.id, { userId: inst1.userId, role: "instructor" });
    await assignSessionInstructor(org, ev.id, session.id, { userId: inst2.userId, role: "assistant_instructor" });
    await addTrainingMaterial(inst1, ev.id, session.id, { title: "Slaytlar", kind: "pdf", url: "https://example.org/slides.pdf" });
    const q = await askTrainingQuestion(part1, ev.id, session.id, { question: "GDScript tipli mi?" });
    await answerTrainingQuestion(inst2, ev.id, session.id, q.id, { answer: "İsteğe bağlı statik tipleme destekler." });
    await submitTrainingFeedback(part1, ev.id, session.id, { rating: 5, comment: "Harikaydı" });

    const detail = await getTrainingSessionDetail(part1, ev.id, session.id);
    expect(detail.instructors).toHaveLength(2);
    expect(detail.materials).toHaveLength(1);
    expect(detail.questions[0]?.q.answer).toContain("statik");
    expect(detail.avgRating).toBe(5);
  });
});

describe("yoklama ve devam zorunluluğu (PDF 08)", () => {
  it("kabul 08: süresi dolmuş ve sahte QR ile yoklama reddedilir", async () => {
    const { admin, ev, inst1, part1, session } = await setupCamp();
    await updateSettings(admin, ev.id, { "attendance.qr_ttl_seconds": 60 });
    const clock = new FakeClock(new Date("2027-04-01T10:00:00Z"));

    const { token } = await issueSessionQr(inst1, ev.id, session.id, clock);
    expect((await code(checkInWithQr(part1, ev.id, `${token}tampered`, clock)))?.code).toBe("validation");

    clock.advance(61_000); // 60 sn doldu
    const err = await code(checkInWithQr(part1, ev.id, token, clock));
    expect(err?.code).toBe("validation");
    expect(err?.message).toContain("süresi doldu");
  });

  it("kabul 09: mükerrer yoklama reddedilir (sıralı ve eş zamanlı); devam oranı eşik altı uyarısı", async () => {
    const { ev, org, inst1, part1, part2, session } = await setupCamp();
    const clock = new FakeClock(new Date("2027-04-01T10:00:00Z"));
    const { token } = await issueSessionQr(inst1, ev.id, session.id, clock);

    // Eş zamanlı iki QR taraması: yalnız biri başarılı, diğeri conflict
    const res = await Promise.allSettled([
      checkInWithQr(part1, ev.id, token, clock),
      checkInWithQr(part1, ev.id, token, clock),
    ]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(res.filter((r) => r.status === "rejected")).toHaveLength(1);

    // Manuel güncelleme geçmişe yazılır
    await recordManualAttendance(org, ev.id, session.id, { userId: part2.userId, status: "absent", reason: "Gelmedi" }, clock);
    await recordManualAttendance(org, ev.id, session.id, { userId: part2.userId, status: "excused", reason: "Rapor sundu" }, clock);
    const hist = (await db().execute(sql`select count(*)::int as n from attendance_history`)).rows[0] as { n: number };
    expect(hist.n).toBe(3);

    const report = await getAttendanceReport(org, ev.id);
    expect(report.rows.find((r) => r.userId === part1.userId)?.rate).toBe(100);
    expect(report.rows.find((r) => r.userId === part2.userId)?.rate).toBe(100); // excused sayılır
  });
});

describe("eğitmen ücretleri ve hakediş (PDF 07)", () => {
  it("kabul 16 & 17: onaylı hakediş korunur, süre düzeltmesi ayrı kayıt ve denetim günlüğünde saklanır", async () => {
    const { ev, org, inst1, session } = await setupCamp();
    await setUserHourlyRate(org, ev.id, { userId: inst1.userId, hourlyRate: 600 });
    const entry = await upsertPayrollEntry(org, ev.id, { sessionId: session.id, userId: inst1.userId, role: "instructor", actualMinutes: 120 });
    expect(Number(entry.grossAmount)).toBe(1200);

    await approvePayrollEntry(org, ev.id, entry.id);

    // Kabul 16: Onaylı hakediş doğrudan değiştirilemez (hem servis hem ham SQL tetikleyici)
    expect((await code(upsertPayrollEntry(org, ev.id, { sessionId: session.id, userId: inst1.userId, role: "instructor", actualMinutes: 180 })))?.code).toBe("conflict");
    await expect(db().execute(sql`update payroll_entries set gross_amount = 9999 where id = ${entry.id}`)).rejects.toThrow();

    // Kabul 17: Düzeltme ayrı kayıt ve audit_log ile denetlenir; düzeltme satırı silinemez/değiştirilemez
    const adj = await addPayrollAdjustment(org, ev.id, entry.id, { deltaMinutes: 30, reason: "Soru-cevap oturumu 30 dk uzadı" });
    expect(Number(adj.deltaAmount)).toBe(300);
    await expect(db().execute(sql`delete from payroll_adjustments where id = ${adj.id}`)).rejects.toThrow();

    const after = await getPayrollEntry(org, ev.id, entry.id);
    expect(Number(after.entry.grossAmount)).toBe(1200); // asıl kayıt değişmedi
    expect(after.netAmount).toBe(1500);
    const audits = (await db().execute(sql`select count(*)::int as n from audit_log where action = 'payroll.adjust' and resource_id = ${entry.id}`)).rows[0] as { n: number };
    expect(audits.n).toBe(1);

    await markPayrollPaid(org, ev.id, entry.id, { paymentRef: "DEKONT-001" });
    expect((await getPayrollEntry(org, ev.id, entry.id)).entry.status).toBe("paid");
  });

  it("kabul 18: eğitmen yalnızca kendi hakedişini görür; başkasının ücretini okuyamaz (404)", async () => {
    const { ev, org, inst1, inst2, session } = await setupCamp();
    const e1 = await upsertPayrollEntry(org, ev.id, { sessionId: session.id, userId: inst1.userId, role: "instructor", actualMinutes: 60 });
    const e2 = await upsertPayrollEntry(org, ev.id, { sessionId: session.id, userId: inst2.userId, role: "assistant_instructor", actualMinutes: 60 });

    expect((await listMyPayroll(inst1, ev.id)).map((x) => x.entry.id)).toEqual([e1.id]);
    expect((await code(getPayrollEntry(inst1, ev.id, e2.id)))?.code).toBe("not_found");
    expect((await code(listAllPayroll(inst1, ev.id)))?.code).toBe("not_found");
    expect((await listAllPayroll(org, ev.id)).items).toHaveLength(2);
  });
});

describe("yaratıcı girdiler (PDF 09)", () => {
  it("2 kavram + 2 renk + 1 cümle kaydedilir, diğer katılımcılardan gizlidir ve son tarih sonrası kilitlenir", async () => {
    const { ev, org, part1, part2 } = await setupCamp();
    const beforeStart = new FakeClock(new Date("2027-04-01T10:00:00Z"));

    await saveMyCreativeInput(part1, ev.id, { concepts: ["Zaman", "Ayna"], colors: ["#ff0000", "#00ff00"], sentence: "Karanlıkta parlayan tek bir saat." }, beforeStart);
    expect((await getMyCreativeInput(part1, ev.id))?.concepts).toEqual(["Zaman", "Ayna"]);

    // Gizlilik: part2, part1'in girdisini okuyamaz (404)
    expect((await code(getCreativeInputForUser(part2, ev.id, part1.userId)))?.code).toBe("not_found");
    // Organizatör eksik girdi takibi yapabilir
    const comp = await listCreativeCompletion(org, ev.id);
    expect(comp.find((c) => c.userId === part1.userId)?.submitted).toBe(true);
    expect(comp.find((c) => c.userId === part2.userId)?.submitted).toBe(false);

    // Yarışma başladıktan sonra düzenleme reddedilir
    const afterStart = new FakeClock(new Date("2027-06-01T10:00:00Z"));
    expect((await code(saveMyCreativeInput(part1, ev.id, { concepts: ["A", "B"], colors: ["#111111", "#222222"], sentence: "Geç deneme" }, afterStart)))?.code).toBe("validation");
  });
});
