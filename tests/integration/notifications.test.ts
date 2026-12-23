import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { runFrequentJobs } from "@/jobs";
import { events } from "@/modules/events/schema";
import { createAnnouncement, listMyNotifications } from "@/modules/notifications/announcements";
import { emailOutbox } from "@/modules/notifications/schema";
import { listTemplates, saveTemplate } from "@/modules/notifications/template-service";
import { render } from "@/modules/notifications/templates";
import { createTrainingSession } from "@/modules/training/service";
import { FakeClock, actorOf, grant, makeEvent, makeUser } from "../fixtures/identity";

const clock = new FakeClock(new Date("2027-03-01T10:00:00Z"));
const later = (h: number) => new Date(clock.now().getTime() + h * 3_600_000);
const outbox = (template: string) => db().select().from(emailOutbox).where(eq(emailOutbox.template, template));

async function published(slug: string) {
  const e = await makeEvent(slug);
  await db().update(events).set({ status: "published", startsAt: later(240), applicationDeadline: later(200) }).where(eq(events.id, e.id));
  return e;
}
async function addParticipant(adminId: string, eventId: string, email: string) {
  const user = await makeUser(email);
  await grant(adminId, user.id, eventId, "participant");
  return user;
}

describe("zamanlı işler ve e-posta şablonları (PDF 14)", () => {
  let adminId: string;
  beforeEach(async () => {
    adminId = (await makeUser("admin@example.edu.tr", { admin: true })).id;
  });

  it("planlı duyuru zamanı gelince kendiliğinden yayınlanır; e-posta tercihi korunur", async () => {
    const e = await published("zaman");
    const p = await addParticipant(adminId, e.id, "oyuncu@example.edu.tr");
    await createAnnouncement(await actorOf(adminId), e.id, { title: "Yarın başlıyor", body: "Saat onda salonda.", publishAt: later(2), sendEmail: true }, clock);
    await runFrequentJobs(clock);
    expect(await outbox("announcement")).toHaveLength(0);
    const after = new FakeClock(later(3));
    await runFrequentJobs(after);
    await runFrequentJobs(after);
    expect(await outbox("announcement")).toHaveLength(1);
    expect((await listMyNotifications(await actorOf(p.id))).filter((n) => n.title === "Yarın başlıyor")).toHaveLength(1);
  });

  it("yaklaşan eğitim bir kez hatırlatılır (panel + e-posta)", async () => {
    const e = await published("hatirlatma");
    await addParticipant(adminId, e.id, "oyuncu@example.edu.tr");
    await createTrainingSession(await actorOf(adminId), e.id, { title: "Godot giriş", location: "B-101", startsAt: later(5).toISOString(), endsAt: later(7).toISOString() });
    await runFrequentJobs(clock);
    await runFrequentJobs(clock);
    expect(await outbox("reminder")).toHaveLength(1);
  });

  it("yönetici şablonu değiştirir; zorunlu yer tutucu silinemez; başkası erişemez", async () => {
    const admin = await actorOf(adminId);
    const other = await actorOf((await makeUser("biri@example.edu.tr")).id);
    await expect(listTemplates(other)).rejects.toMatchObject({ code: "forbidden" });
    await expect(saveTemplate(other, "announcement", { subject: "Konu", body: "{{mesaj}} metni" })).rejects.toMatchObject({ code: "forbidden" });
    await expect(saveTemplate(admin, "activation", { subject: "Hoş geldin", body: "Bağlantısız bir metin" })).rejects.toMatchObject({ code: "validation" });
    await saveTemplate(admin, "announcement", { subject: "[Jam] {{baslik}}", body: "{{mesaj}}\n-- ekip" });
    expect(await render("announcement", { title: "A\nBcc: x@y.z", body: "{{baslik}}" }, clock)).toEqual({ subject: "[Jam] A Bcc: x@y.z", text: "{{baslik}}\n-- ekip" });
  });
});
