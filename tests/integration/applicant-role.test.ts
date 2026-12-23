import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addQuestion, getMyApplication, removeQuestion, submitApplication } from "@/modules/applications/service";
import { saveMyCreativeInput } from "@/modules/creative/service";
import { updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { can } from "@/modules/identity/authorization";
import { limitWrites, WRITES_PER_MINUTE } from "@/modules/identity/rate-limit";
import { listAssignableUsers } from "@/modules/identity/service";
import { formFor, makeFaculty, makeOpenEvent, clockMid, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, FakeClock, makeUser } from "../fixtures/identity";
import { assignMember } from "@/modules/identity/service";

let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => __setStorageForTests(undefined));

describe("başvuran rolü ve gizlilik (PDF 01, 23, 24)", () => {
  it("başvuru yapan kişi o etkinlikte 'başvuran' olur; rol hiçbir yetki açmaz", async () => {
    const e = await makeOpenEvent();
    const f = await makeFaculty();
    const student = await makeUser("ogrenci@example.edu.tr");
    const fileId = await uploadFor(student.id, e.id, storage);
    await submitApplication(await actorOf(student.id), e.id, formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: fileId }), clockMid());
    const actor = await actorOf(student.id);
    expect(actor.memberships).toEqual([{ eventId: e.id, role: "applicant" }]);
    for (const action of ["event.panel.access", "application.review", "media.access", "training.access"] as const) {
      expect(can(actor, action, { eventId: e.id }), action).toBe(false);
    }
  });

  it("organizatöre hesap listesi verilmez; yalnızca hesap yöneticisine", async () => {
    const e = await makeOpenEvent();
    const org = await makeUser("org@example.edu.tr");
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    await assignMember(await actorOf(admin.id), { userId: org.id, eventId: e.id, role: "organizer" });
    expect(await listAssignableUsers(await actorOf(org.id), e.id)).toEqual([]);
    expect((await listAssignableUsers(await actorOf(admin.id), e.id)).length).toBe(2);
  });

  it("yazma istekleri kullanıcı başına dakikada sınırlanır; pencere dolunca açılır", async () => {
    const clock = new FakeClock();
    for (let i = 0; i < WRITES_PER_MINUTE; i++) await limitWrites("u1", clock);
    await expect(limitWrites("u1", clock)).rejects.toMatchObject({ code: "rate_limited" });
    await expect(limitWrites("u2", clock)).resolves.toBeUndefined();
    clock.advance(60_000);
    await expect(limitWrites("u1", clock)).resolves.toBeUndefined();
    expect((await db().execute(sql`select count(*)::int as n from rate_limits`)).rows[0]).toMatchObject({ n: 3 });
  });
});

describe("ek başvuru soruları ve yaratıcı girdi türleri (PDF 03, 09, 20)", () => {
  it("zorunlu soru yanıtsız reddedilir; yanıt soru metniyle saklanır; bilinmeyen kimlik yok sayılır", async () => {
    const e = await makeOpenEvent();
    const f = await makeFaculty();
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const student = await makeUser("ogrenci@example.edu.tr");
    const q = await addQuestion(await actorOf(admin.id), e.id, { label: "Hangi motoru kullanırsın?", required: true });
    await expect(addQuestion(await actorOf(student.id), e.id, { label: "Sızma denemesi" })).rejects.toMatchObject({ code: "not_found" });
    const fileId = await uploadFor(student.id, e.id, storage);
    const form = (answers: Record<string, string>) => formFor({ facultyId: f.faculty.id, departmentId: f.department.id, transcriptFileId: fileId }, { answers });
    await expect(submitApplication(await actorOf(student.id), e.id, form({}), clockMid())).rejects.toMatchObject({ code: "validation" });
    const a = await submitApplication(await actorOf(student.id), e.id, form({ [q.id]: "Godot", "yok-boyle": "x" }), clockMid());
    expect(a.answers).toEqual([{ id: q.id, label: "Hangi motoru kullanırsın?", value: "Godot" }]);
    await removeQuestion(await actorOf(admin.id), e.id, q.id);
    expect((await getMyApplication(await actorOf(student.id), e.id))?.answers).toHaveLength(1); // geçmiş yanıt korunur
  });

  it("cümle ve renk kapatılabilir; kalan tür yine zorunlu", async () => {
    const e = await makeOpenEvent();
    const admin = await actorOf((await makeUser("admin@example.edu.tr", { admin: true })).id);
    const player = await makeUser("oyuncu@example.edu.tr");
    await assignMember(admin, { userId: player.id, eventId: e.id, role: "participant" });
    await updateSettings(admin, e.id, { "creative.color_count": "0", "creative.sentence": "0" });
    const actor = await actorOf(player.id);
    const clock = new FakeClock(new Date("2020-01-01T00:00:00Z"));
    await expect(saveMyCreativeInput(actor, e.id, { concepts: ["Yankı"], colors: [], sentence: "" }, clock)).rejects.toMatchObject({ code: "validation" });
    const row = await saveMyCreativeInput(actor, e.id, { concepts: ["Yankı", "Sis"], colors: [], sentence: "yok sayılır" }, clock);
    expect(row).toMatchObject({ colors: [], sentence: "" });
  });
});
