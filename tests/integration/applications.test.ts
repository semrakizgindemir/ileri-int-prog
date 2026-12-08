import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { __resetEnvForTests } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { cleanupOrphanTranscripts, createDepartment, createFaculty, deleteDepartment, deleteFaculty, getMyApplication, submitApplication, updateApplication, uploadTranscript } from "@/modules/applications/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { createUser, issueToken, completeWithToken } from "@/modules/identity/service";
import { actorOf, FakeClock, makeUser } from "../fixtures/identity";
import { exe, MemoryStorage, pdf, png } from "../fixtures/files";
import { clockMid, formFor, makeFaculty, makeOpenEvent, unpublish, uploadFor } from "../fixtures/applications";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => { __setStorageForTests(undefined); delete process.env.UPLOAD_USER_QUOTA_MB; __resetEnvForTests(); });

async function world() {
  const e = await makeOpenEvent();
  const f = await makeFaculty();
  const student = await makeUser("ogrenci@example.edu.tr", { fullName: "Test Öğrenci" });
  const actor = await actorOf(student.id);
  const fileId = await uploadFor(student.id, e.id, storage);
  const form = (over: Record<string, unknown> = {}) => formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: fileId }, over);
  return { e, f, student, actor, fileId, form, clock: clockMid() };
}

describe("başvuru oluşturma (PDF 03)", () => {
  it("geçerli başvuru kaydedilir; onay e-postası aynı işlemde kuyruğa yazılır ve kişisel veri içermez", async () => {
    const { e, actor, form, clock } = await world();
    const a = await submitApplication(actor, e.id, form(), clock);
    expect(a).toMatchObject({ status: "submitted", studentStatus: "pending", gpa: "3.25", grade: 2, category: "programmer" });
    const mail = (await db().execute(sql`select to_email, template, payload from email_outbox`)).rows as Array<{ to_email: string; template: string; payload: Record<string, unknown> }>;
    expect(mail).toHaveLength(1);
    expect(mail[0]).toMatchObject({ to_email: "ogrenci@example.edu.tr", template: "application_received" });
    expect(JSON.stringify(mail[0]!.payload)).not.toContain("20240001"); // öğrenci no e-postaya/kuyruğa girmez
    expect((await db().execute(sql`select 1 from audit_log where action = 'application.submit'`)).rows).toHaveLength(1);
  });

  it("kabul 01: hızlı çift tıklama/eşzamanlı gönderimde tek başvuru oluşur (DB UNIQUE)", async () => {
    const { e, actor, form, clock } = await world();
    const results = await Promise.all(Array.from({ length: 8 }, () => submitApplication(actor, e.id, form(), clock).then(() => "ok", (err: AppError) => err.code)));
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect(results.filter((r) => r === "conflict")).toHaveLength(7);
    expect((await db().execute(sql`select count(*)::int as n from applications`)).rows[0]).toMatchObject({ n: 1 });
    expect((await db().execute(sql`select count(*)::int as n from email_outbox`)).rows[0]).toMatchObject({ n: 1 }); // tek e-posta
  });

  it("kabul 01: aynı öğrenci numarasıyla ikinci hesap başvuramaz; ret sonrası numara serbest kalır", async () => {
    const { e, f, actor, form, clock } = await world();
    const first = await submitApplication(actor, e.id, form(), clock);
    const second = await makeUser("ikinci@example.edu.tr");
    const file2 = await uploadFor(second.id, e.id, storage);
    const form2 = formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: file2 });
    const err = await code(submitApplication(await actorOf(second.id), e.id, form2, clock));
    expect(err).toMatchObject({ code: "conflict" });
    expect(err?.message).toContain("öğrenci numarası");
    await db().execute(sql`update applications set status = 'rejected' where id = ${first.id}`);
    await expect(submitApplication(await actorOf(second.id), e.id, form2, clock)).resolves.toBeDefined();
  });

  it("aynı kişi farklı etkinliklere başvurabilir", async () => {
    const { actor, student, f, clock } = await world();
    const e2 = await makeOpenEvent("jam-2");
    const file = await uploadFor(student.id, e2.id, storage);
    await expect(submitApplication(actor, e2.id, formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: file }), clock)).resolves.toBeDefined();
  });
});

describe("kimin başvurabileceği (OBS yok: doğrulanmış BAÜN e-postası)", () => {
  it("e-postası doğrulanmamış (aktive edilmemiş) hesap başvuramaz", async () => {
    const { e, f, clock } = await world();
    const u = await createUser({ email: "dogrulanmamis@example.edu.tr", fullName: "Doğrulanmamış" }); // parola/aktivasyon yok
    const err = await code(submitApplication(await actorOf(u.id), e.id, formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: "00000000-0000-4000-8000-000000000000" }), clock));
    expect(err?.code).toBe("forbidden");
  });

  it("izinli alan adı dışındaki hesap başvuramaz (yapılandırma sonradan değişse de her başvuruda yeniden denetlenir)", async () => {
    const { e, f, clock } = await world();
    const dis = await createUser({ email: "dis@gmail.com", fullName: "Dış Kişi" });
    await completeWithToken("activation", await issueToken(dis.id, "activation"), "Sentetik-Parola-123");
    const err = await code(submitApplication(await actorOf(dis.id), e.id, formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: "00000000-0000-4000-8000-000000000000" }), clock));
    expect(err?.code).toBe("forbidden");
    expect((await code(uploadTranscript(await actorOf(dis.id), e.id, pdf(), "t.pdf", clock)))?.code).toBe("forbidden");
  });

  it("pasif hesap başvuramaz", async () => {
    const { e, student, actor, form, clock } = await world();
    await db().execute(sql`update users set is_active = false where id = ${student.id}`);
    expect((await code(submitApplication(actor, e.id, form(), clock)))?.code).toBe("forbidden");
  });
});

describe("başvuru penceresi (sunucu saati)", () => {
  it("açılmadan, süre dolduktan sonra ve yayında değilken başvuru/yükleme reddedilir", async () => {
    const { e, actor, form } = await world();
    expect((await code(submitApplication(actor, e.id, form(), new FakeClock(new Date("2027-04-30T23:59:00Z")))))?.message).toContain("açılmadı");
    expect((await code(submitApplication(actor, e.id, form(), new FakeClock(new Date("2027-07-01T21:00:00Z")))))?.message).toContain("süresi doldu");
    expect((await code(uploadTranscript(actor, e.id, pdf(), "t.pdf", new FakeClock(new Date("2027-07-02T00:00:00Z")))))?.code).toBe("validation");
    await unpublish(e.id);
    expect((await code(submitApplication(actor, e.id, form(), clockMid())))?.message).toContain("başvuruya açık değil");
    await expect(db().execute(sql`select 1 from applications`)).resolves.toMatchObject({ rows: [] });
  });

  it("son saniyede kabul edilir", async () => {
    const { e, actor, form } = await world();
    await expect(submitApplication(actor, e.id, form(), new FakeClock(new Date("2027-07-01T20:59:00Z")))).resolves.toBeDefined();
  });
});

describe("süre içinde güncelleme ve sonuç takibi", () => {
  it("süre içinde güncellenir; süre dolunca ve karar verilince güncellenemez", async () => {
    const { e, actor, form, clock } = await world();
    await submitApplication(actor, e.id, form(), clock);
    await updateApplication(actor, e.id, form({ phone: "0555 111 11 11", motivation: "Oyun yapmak istiyorum" }), clock);
    expect(await getMyApplication(actor, e.id)).toMatchObject({ phone: "0555 111 11 11", motivation: "Oyun yapmak istiyorum" });
    expect((await code(updateApplication(actor, e.id, form(), new FakeClock(new Date("2027-07-02T00:00:00Z")))))?.code).toBe("validation");
    await db().execute(sql`update applications set status = 'accepted'`);
    expect((await code(updateApplication(actor, e.id, form(), clock)))?.message).toContain("güncellenemez");
  });

  it("transkript değişince eski dosya depodan silinir ve öğrenci durumu yeniden incelemeye döner", async () => {
    const { e, student, actor, form, fileId, clock } = await world();
    await submitApplication(actor, e.id, form(), clock);
    await db().execute(sql`update applications set student_status = 'verified'`);
    const newFile = await uploadFor(student.id, e.id, storage, png(100));
    await updateApplication(actor, e.id, form({ transcriptFileId: newFile }), clock);
    expect((await getMyApplication(actor, e.id))).toMatchObject({ transcriptFileId: newFile, studentStatus: "pending" });
    expect((await db().execute(sql`select deleted_at from files where id = ${fileId}`)).rows[0]).toMatchObject({ deleted_at: expect.anything() });
    expect(storage.map.size).toBe(1);
  });

  it("başvuru yalnızca sahibine görünür", async () => {
    const { e, actor, form, clock } = await world();
    await submitApplication(actor, e.id, form(), clock);
    const other = await makeUser("baska@example.edu.tr");
    expect(await getMyApplication(await actorOf(other.id), e.id)).toBeUndefined();
  });
});

describe("kabul 06: başkasının/yanlış transkripti başvuruya bağlanamaz", () => {
  it("başka kullanıcının, başka etkinliğin veya var olmayan dosyası reddedilir", async () => {
    const { e, f, actor, form, clock } = await world();
    const victim = await makeUser("kurban@example.edu.tr");
    const victimFile = await uploadFor(victim.id, e.id, storage);
    expect((await code(submitApplication(actor, e.id, form({ transcriptFileId: victimFile }), clock)))?.code).toBe("not_found");
    const e2 = await makeOpenEvent("diger");
    const mineElsewhere = await uploadFor((await makeUser("ben@example.edu.tr")).id, e2.id, storage);
    const ben = await actorOf((await db().execute(sql`select id from users where email = 'ben@example.edu.tr'`)).rows[0]!.id as string);
    expect((await code(submitApplication(ben, e.id, formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: mineElsewhere }), clock)))?.code).toBe("not_found");
    expect((await code(submitApplication(actor, e.id, form({ transcriptFileId: "00000000-0000-4000-8000-000000000000" }), clock)))?.code).toBe("not_found");
  });

  it("aynı transkript ikinci başvuruda kullanılamaz", async () => {
    const { e, f, student, actor, form, clock } = await world();
    const a = await submitApplication(actor, e.id, form(), clock);
    const e2 = await makeOpenEvent("jam-b");
    void student; void a;
    // aynı dosya başka etkinlik için de kullanılamaz (etkinlik eşleşmesi)
    expect((await code(submitApplication(actor, e2.id, formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: a.transcriptFileId }), clock)))?.code).toBe("not_found");
  });
});

describe("alan doğrulaması", () => {
  it("geçersiz alanlar reddedilir", async () => {
    const { e, actor, form, clock } = await world();
    const bad: Array<[string, Record<string, unknown>]> = [
      ["gpa 4.5", { gpa: "4,5" }], ["gpa metin", { gpa: "iyi" }], ["gpa 3.456", { gpa: "3.456" }],
      ["sınıf 9", { grade: "9" }], ["öğrenci no harf", { studentNo: "20A40001" }], ["öğrenci no kısa", { studentNo: "123" }],
      ["telefon", { phone: "<script>" }], ["kategori", { category: "yönetici" }],
      ["github", { githubUsername: "a b/c" }], ["portfolyo http", { portfolioUrl: "http://x.com" }], ["portfolyo js", { portfolioUrl: "javascript:alert(1)" }],
      ["ad kısa", { fullName: "A" }], ["motivasyon uzun", { motivation: "x".repeat(3001) }], ["ek alan", { rol: "admin" }],
    ];
    for (const [label, over] of bad) expect((await code(submitApplication(actor, e.id, form(over), clock)))?.code, label).toBe("validation");
    expect((await db().execute(sql`select count(*)::int as n from applications`)).rows[0]).toMatchObject({ n: 0 });
  });

  it("GitHub adresi/@kullanıcı biçimleri kullanıcı adına indirgenir; bölüm fakülteye ait olmalı", async () => {
    const { e, f, actor, form, clock } = await world();
    expect((await code(submitApplication(actor, e.id, form({ departmentId: f.otherDepartment.id }), clock)))?.message).toContain("fakülteye");
    const a = await submitApplication(actor, e.id, form({ githubUsername: "https://github.com/octo-cat/", portfolioUrl: "https://octo.example/portfolio" }), clock);
    expect(a).toMatchObject({ githubUsername: "octo-cat", portfolioUrl: "https://octo.example/portfolio" });
  });

  it("veritabanı kısıtları: uygulamayı atlayan geçersiz yazma da reddedilir", async () => {
    const { e, student, f, fileId } = await world();
    const ins = (gpa: number, grade: number, status: string, category: string) =>
      db().execute(sql`insert into applications (event_id, user_id, full_name, student_no, phone, faculty_id, department_id, grade, gpa, category, status, transcript_file_id)
        values (${e.id}, ${student.id}, 'Ad Soyad', '12345', '555', ${f.faculty.id}, ${f.department.id}, ${grade}, ${gpa}, ${category}, ${status}, ${fileId})`);
    await expect(ins(5.0, 2, "submitted", "programmer")).rejects.toThrow();
    await expect(ins(3.0, 9, "submitted", "programmer")).rejects.toThrow();
    await expect(ins(3.0, 2, "hacked", "programmer")).rejects.toThrow();
    await expect(ins(3.0, 2, "submitted", "yonetici")).rejects.toThrow();
    await expect(ins(3.0, 2, "submitted", "programmer")).resolves.toBeDefined();
  });
});

describe("transkript yükleme ucu (kabul 19)", () => {
  it("geçerli dosya kabul edilir; zararlı/yanlış tür reddedilir ve depoya yazılmaz", async () => {
    const { e, actor, clock } = await world();
    const before = storage.map.size;
    expect(await uploadTranscript(actor, e.id, pdf(), "transkript.pdf", clock)).toMatchObject({ name: "transkript.pdf" });
    expect(storage.map.size).toBe(before + 1);
    for (const [data, name] of [[exe(), "transkript.pdf"], [pdf("/JavaScript (x)"), "t.pdf"], [pdf(), "t.exe.pdf"], [pdf(), "t.png"]] as const) {
      expect((await code(uploadTranscript(actor, e.id, Buffer.from(data), name, clock)))?.code, name).toBe("validation");
    }
    expect(storage.map.size).toBe(before + 1);
  });

  it("boyut sınırı etkinlik ayarından gelir", async () => {
    const { e, actor, clock } = await world();
    const { updateSettings } = await import("@/modules/events/service");
    await updateSettings(await actorOf((await makeUser("admin@example.edu.tr", { admin: true })).id), e.id, { "upload.transcript_max_mb": 1 });
    expect((await code(uploadTranscript(actor, e.id, png(2 * 1024 * 1024), "t.png", clock)))?.message).toContain("1 MB");
    await expect(uploadTranscript(actor, e.id, png(500 * 1024), "t.png", clock)).resolves.toBeDefined();
  });

  it("saatlik yükleme sınırı aşılamaz", async () => {
    const { e, actor, clock } = await world();
    const rs: Array<string | undefined> = [];
    for (let i = 0; i < 22; i++) rs.push((await code(uploadTranscript(actor, e.id, png(10 + i), "t.png", clock)))?.code);
    expect(rs.filter((r) => r === "rate_limited").length).toBeGreaterThanOrEqual(2);
  });
});

describe("dinamik başvuru alanları, fakülte yönetimi ve yetim dosya temizliği (Faz 3.2b)", () => {
  it("etkinlik ayarından zorunlu yapılan alan boş bırakılamaz", async () => {
    const { e, actor, form, clock } = await world();
    const { updateSettings } = await import("@/modules/events/service");
    const admin = await actorOf((await makeUser("admin-req@example.edu.tr", { admin: true })).id);
    await updateSettings(admin, e.id, { "application.require_github": 1, "application.require_motivation": 1 });

    expect((await code(submitApplication(actor, e.id, form({ githubUsername: "", motivation: "Çok istiyorum" }), clock)))?.code).toBe("validation");
    expect((await code(submitApplication(actor, e.id, form({ githubUsername: "octo", motivation: "" }), clock)))?.code).toBe("validation");
    await expect(submitApplication(actor, e.id, form({ githubUsername: "octo", motivation: "Çok istiyorum" }), clock)).resolves.toBeDefined();
  });

  it("fakülte ve bölüm yönetimi yalnızca sistem yöneticisine açıktır; başvuruya bağlı kayıt silinemez", async () => {
    const { e, f, actor, form, clock } = await world();
    const admin = await actorOf((await makeUser("admin-cat@example.edu.tr", { admin: true })).id);
    expect((await code(createFaculty(actor, { name: "Yetkisiz Fakülte", sortOrder: 1 })))?.code).toBe("forbidden");

    const fac = await createFaculty(admin, { name: "Sanat Fakültesi", sortOrder: 5 });
    const dep = await createDepartment(admin, { facultyId: fac.id, name: "Dijital Oyun", sortOrder: 1 });
    expect((await code(deleteFaculty(admin, fac.id)))?.code).toBe("conflict"); // bağlı bölüm var
    await deleteDepartment(admin, dep.id);
    await deleteFaculty(admin, fac.id);

    await submitApplication(actor, e.id, form(), clock);
    expect((await code(deleteDepartment(admin, f.department.id)))?.code).toBe("conflict"); // bağlı başvuru var
  });

  it("yetim transkript temizliği yalnızca süresi dolmuş ve başvuruya bağlanmamış dosyaları siler", async () => {
    const { e, student, actor, fileId, form, clock } = await world();
    await submitApplication(actor, e.id, form(), clock); // fileId başvuruya bağlı
    const orphanOld = await uploadFor(student.id, e.id, storage);
    const orphanFresh = await uploadFor(student.id, e.id, storage);
    // orphanOld ve fileId'yi 48 saat eskiye çek
    await db().execute(sql`update files set created_at = now() - interval '48 hours' where id in (${orphanOld}, ${fileId})`);

    const res = await cleanupOrphanTranscripts({ olderThanMs: 24 * 60 * 60 * 1000, storage });
    expect(res).toEqual({ checked: 2, deleted: 1 });
    const rows = (await db().execute(sql`select id, deleted_at is not null as del from files where id in (${fileId}, ${orphanOld}, ${orphanFresh})`)).rows as Array<{ id: string; del: boolean }>;
    const byId = new Map(rows.map((r) => [r.id, r.del]));
    expect(byId.get(fileId)).toBe(false);      // başvuruya bağlı, korunur
    expect(byId.get(orphanOld)).toBe(true);    // yetim ve eski, silinir
    expect(byId.get(orphanFresh)).toBe(false); // henüz yeni, korunur
  });
});
