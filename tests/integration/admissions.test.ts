import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { expireAndPromoteWaitlist, getMyOffer, issueOffer, respondToOffer } from "@/modules/admissions/service";
import { submitApplication } from "@/modules/applications/service";
import { updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { can } from "@/modules/identity/authorization";
import { processOutbox } from "@/modules/notifications/service";
import { setManualDecision } from "@/modules/selection/service";
import { clockMid, formFor, makeFaculty, makeOpenEvent, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => { __setStorageForTests(undefined); });

async function setupAdmissions(quota = 1) {
  const admin = await actorOf((await makeUser("admin-adm@example.edu.tr", { admin: true })).id);
  const orgUser = await makeUser("org-adm@example.edu.tr", { fullName: "Org Kabul" });
  const ev = await makeOpenEvent("kabul-2026");
  await grant(admin.userId, orgUser.id, ev.id, "organizer");
  await updateSettings(admin, ev.id, { "quota.programmer": quota, "admissions.confirm_hours": 24 });
  const org = await actorOf(orgUser.id);
  const fac = await makeFaculty();
  const clock = new FakeClock(clockMid().now());

  const apply = async (email: string, studentNo: string) => {
    const u = await makeUser(email, { fullName: `Aday ${studentNo}` });
    const actor = await actorOf(u.id);
    const fileId = await uploadFor(u.id, ev.id, storage);
    const app = await submitApplication(actor, ev.id, formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: fileId }, { studentNo }), clock);
    return { u, actor, app };
  };
  return { admin, org, ev, fac, clock, apply };
}

describe("kabul ve katılım onayı (PDF 05)", () => {
  it("kabul 02: son kontenjan için iki eş zamanlı kabul kotayı aşmaz", async () => {
    const { org, ev, clock, apply } = await setupAdmissions(1);
    const a1 = await apply("yarisan1@example.edu.tr", "202450001");
    const a2 = await apply("yarisan2@example.edu.tr", "202450002");

    const results = await Promise.allSettled([
      issueOffer(org, ev.id, a1.app.id, clock),
      issueOffer(org, ev.id, a2.app.id, clock),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled");
    const fail = results.filter((r) => r.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(fail).toHaveLength(1);
    expect((fail[0] as PromiseRejectedResult).reason).toBeInstanceOf(AppError);
    expect(((fail[0] as PromiseRejectedResult).reason as AppError).code).toBe("conflict");

    const cnt = (await db().execute(sql`select count(*)::int as n from admission_offers where event_id = ${ev.id} and status in ('pending', 'confirmed')`)).rows[0] as { n: number };
    expect(cnt.n).toBe(1);

    // Servisi atlayan ham SQL INSERT bile DB kapasite tetikleyicisiyle reddedilir
    const a3 = await apply("ham-sql@example.edu.tr", "202450003");
    await expect(
      db().execute(sql`insert into admission_offers (event_id, application_id, user_id, category, status, expires_at, invited_by)
        values (${ev.id}, ${a3.app.id}, ${a3.u.id}, 'programmer', 'pending', now() + interval '1 day', ${org.userId})`),
    ).rejects.toThrow();
  });

  it("kabul 04: e-posta hatasında kabul kaydı korunur ve outbox ile tekrar gönderilir", async () => {
    const { org, ev, clock, apply } = await setupAdmissions(2);
    const a1 = await apply("mail-hata@example.edu.tr", "202450010");

    // Önce başvuru alındı e-postasını temizle
    await processOutbox({ clock, transport: { send: async () => undefined } });

    const offer = await issueOffer(org, ev.id, a1.app.id, clock);
    expect(offer.status).toBe("pending");

    // 1. gönderim denemesi SMTP hatası verir → teklif korunur, e-posta yeniden denenmek üzere bekler
    const failRes = await processOutbox({
      clock,
      transport: { send: async () => { throw new Error("SMTP 503 temporary failure"); } },
    });
    expect(failRes.retried).toBe(1);
    expect((await getMyOffer(a1.actor, ev.id))?.status).toBe("pending");

    // Bekleme süresi geçince 2. deneme başarılı olur
    clock.advance(5 * 60_000);
    const sent: Array<{ to: string; subject: string }> = [];
    const okRes = await processOutbox({
      clock,
      transport: { send: async (m) => { sent.push({ to: m.to, subject: m.subject }); } },
    });
    expect(okRes.sent).toBe(1);
    expect(sent[0]?.to).toBe("mail-hata@example.edu.tr");
    expect(sent[0]?.subject).toContain("Katılım daveti");
  });

  it("onaylayan adaya otomatik katılımcı rolü verilir; süresi dolan davet yedek adaya devredilir", async () => {
    const { org, ev, clock, apply } = await setupAdmissions(1);
    const a1 = await apply("asil@example.edu.tr", "202450021");
    const a2 = await apply("yedek@example.edu.tr", "202450022");
    await setManualDecision(org, ev.id, a2.app.id, { decision: "waitlisted", rankOrder: 1, reason: "Yedek liste 1. sıra" });

    // Yetkisiz kullanıcı davet oluşturamaz (404)
    expect((await code(issueOffer(a1.actor, ev.id, a1.app.id, clock)))?.code).toBe("not_found");

    await issueOffer(org, ev.id, a1.app.id, clock);

    // 25 saat sonra (confirm_hours = 24) a1 onaylayamaz
    clock.advance(25 * 3600_000);
    expect((await code(respondToOffer(a1.actor, ev.id, "confirm", clock)))?.code).toBe("validation");

    // Süresi dolan kapatılır ve yedek a2 otomatik davet edilir
    const res = await expireAndPromoteWaitlist(org, ev.id, clock);
    expect(res).toEqual({ expired: 1, promoted: 1 });

    const a2Offer = await getMyOffer(a2.actor, ev.id);
    expect(a2Offer?.status).toBe("pending");

    // a2 onaylar → etkinlikte participant rolü kazanır
    await respondToOffer(a2.actor, ev.id, "confirm", clock);
    const updatedActor = await actorOf(a2.u.id);
    expect(can(updatedActor, "event.panel.access", { eventId: ev.id })).toBe(true);
  });
});
