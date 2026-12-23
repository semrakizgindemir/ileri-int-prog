import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { submitApplication } from "@/modules/applications/service";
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
