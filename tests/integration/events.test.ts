import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  createEvent, getLandingData, getSetting, getSettings, getTheme, getViewableEvent, updateEvent, updateSettings, updateTheme,
} from "@/modules/events/service";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
const info = (over: Record<string, unknown> = {}) => ({
  name: "Test Etkinliği", year: 2027, status: "draft", kind: "", tagline: "", description: "", rules: "",
  applicationDeadline: "", startsAt: "", endsAt: "", ...over,
});

async function setup() {
  const admin = await makeUser("admin@example.edu.tr", { admin: true });
  const org = await makeUser("org@example.edu.tr");
  const other = await makeUser("other@example.edu.tr");
  const a = await createEvent(await actorOf(admin.id), { slug: "jam-a", name: "Jam A", year: 2027 });
  const b = await createEvent(await actorOf(admin.id), { slug: "jam-b", name: "Jam B", year: 2027 });
  await grant(admin.id, org.id, a.id, "organizer");
  await grant(admin.id, other.id, b.id, "organizer");
  return { admin, org, other, a, b };
}

describe("etkinlik oluşturma ve düzenleme (PDF 02)", () => {
  it("yalnızca sistem yöneticisi etkinlik açar; adres benzersiz ve biçimli olmalı", async () => {
    const { admin, org } = await setup();
    expect((await code(createEvent(await actorOf(org.id), { slug: "yeni", name: "Yeni Jam", year: 2028 })))?.code).toBe("forbidden");
    expect((await code(createEvent(await actorOf(admin.id), { slug: "jam-a", name: "Yinelenen", year: 2028 })))?.code).toBe("conflict");
    expect((await code(createEvent(await actorOf(admin.id), { slug: "Bozuk Ad!", name: "Bozuk Jam", year: 2028 })))?.code).toBe("validation");
  });

  it("organizatör kendi etkinliğini düzenler; başka etkinliğin organizatörü için 404", async () => {
    const { org, other, a } = await setup();
    const ok = await updateEvent(await actorOf(org.id), a.id, info({ name: "Yeni Ad", startsAt: "2027-12-20T10:00", applicationDeadline: "2027-11-24T23:59", status: "published" }));
    expect(ok.name).toBe("Yeni Ad");
    expect(ok.startsAt?.toISOString()).toBe("2027-12-20T07:00:00.000Z"); // İstanbul +03:00
    expect((await code(updateEvent(await actorOf(other.id), a.id, info())))?.code).toBe("not_found");
  });

  it("tarihsiz yayın uygulamada ve veritabanında reddedilir; tarih sırası denetlenir", async () => {
    const { org, a } = await setup();
    const actor = await actorOf(org.id);
    expect((await code(updateEvent(actor, a.id, info({ status: "published" }))))?.code).toBe("validation");
    expect((await code(updateEvent(actor, a.id, info({ startsAt: "2027-12-20T10:00", endsAt: "2027-12-19T10:00" }))))?.code).toBe("validation");
    expect((await code(updateEvent(actor, a.id, info({ startsAt: "2027-12-20T10:00", applicationDeadline: "2027-12-21T10:00" }))))?.code).toBe("validation");
    // uygulamayı atlayan doğrudan yazma da durdurulur
    await expect(db().execute(sql`update events set status = 'published' where id = ${a.id}`)).rejects.toThrow();
  });

  it("taslak etkinliği yalnızca yöneticiler görür (herkese açık 404 gibi davranır)", async () => {
    const { org, other, a } = await setup();
    expect(await getViewableEvent(null, "jam-a")).toBeNull();
    expect(await getViewableEvent(await actorOf(other.id), "jam-a")).toBeNull();
    expect((await getViewableEvent(await actorOf(org.id), "jam-a"))?.id).toBe(a.id);
    await updateEvent(await actorOf(org.id), a.id, info({ status: "published", startsAt: "2027-12-20T10:00", applicationDeadline: "2027-11-24T23:59" }));
    expect((await getViewableEvent(null, "jam-a"))?.id).toBe(a.id);
  });
});

describe("yapılandırma — sabit kodlu değer yok (PDF 20)", () => {
  it("kayıt yoksa katalog varsayılanı; güncelleme okunur ve yalnızca o etkinliği etkiler", async () => {
    const { org, a, b } = await setup();
    const actor = await actorOf(org.id);
    expect(await getSetting(a.id, "quota.programmer")).toBe(40);
    await updateSettings(actor, a.id, { "quota.programmer": "55", "selection.min_score": 70 });
    expect(await getSetting(a.id, "quota.programmer")).toBe(55);
    expect(await getSetting(a.id, "selection.min_score")).toBe(70);
    expect(await getSetting(b.id, "quota.programmer")).toBe(40);
    const view = await getSettings(actor, a.id);
    expect(view.find((s) => s.key === "quota.programmer")).toMatchObject({ value: 55, isDefault: false });
    expect(view.find((s) => s.key === "quota.designer")).toMatchObject({ value: 20, isDefault: true });
  });

  it("geçersiz/bilinmeyen ayar reddedilir; yetkisiz kullanıcı 404 alır", async () => {
    const { org, other, a } = await setup();
    const actor = await actorOf(org.id);
    expect((await code(updateSettings(actor, a.id, { "quota.programmer": -3 })))?.code).toBe("validation");
    expect((await code(updateSettings(actor, a.id, { "quota.programmer": "abc" })))?.code).toBe("validation");
    expect((await code(updateSettings(actor, a.id, { "evil.key": 1 })))?.code).toBe("validation");
    expect((await code(updateSettings(await actorOf(other.id), a.id, { "quota.programmer": 5 })))?.code).toBe("not_found");
    expect((await code(getSettings(await actorOf(other.id), a.id)))?.code).toBe("not_found");
    expect(await getSetting(a.id, "quota.programmer")).toBe(40);
  });
});

describe("etkinlik teması (kabul 20: yeni tema eski etkinliği etkilemez)", () => {
  const theme = (over: Record<string, unknown> = {}) => ({ palette: "night", font: "mono", homeLayout: "compact", heroTitle: "Başlık", logoUrl: "", coverUrl: "", backgroundUrl: "", ...over });

  it("tema yalnızca ilgili etkinliğe uygulanır", async () => {
    const { org, a, b } = await setup();
    expect((await getTheme(a.id)).palette).toBe("poster");
    await updateTheme(await actorOf(org.id), a.id, theme({ logoUrl: "https://example.com/logo.png" }));
    expect(await getTheme(a.id)).toMatchObject({ palette: "night", font: "mono", logoUrl: "https://example.com/logo.png" });
    expect((await getTheme(b.id)).palette).toBe("poster");
  });

  it("geçersiz palet ve https dışı görsel adresi reddedilir (uygulama + veritabanı)", async () => {
    const { org, other, a } = await setup();
    const actor = await actorOf(org.id);
    expect((await code(updateTheme(actor, a.id, theme({ palette: "neon" }))))?.code).toBe("validation");
    expect((await code(updateTheme(actor, a.id, theme({ logoUrl: "javascript:alert(1)" }))))?.code).toBe("validation");
    expect((await code(updateTheme(actor, a.id, theme({ coverUrl: "http://example.com/x.png" }))))?.code).toBe("validation");
    expect((await code(updateTheme(await actorOf(other.id), a.id, theme())))?.code).toBe("not_found");
    await expect(db().execute(sql`insert into event_themes (event_id, logo_url) values (${a.id}, 'javascript:alert(1)')`)).rejects.toThrow();
  });
});

describe("ana sayfa verisi gerçek veriden gelir", () => {
  it("taslak görünmez; yaklaşan yayın seçilir; arşiv ve sayılar hesaplanır", async () => {
    const { admin, org, a, b } = await setup();
    const clock = new FakeClock(new Date("2027-06-01T00:00:00Z"));
    expect((await getLandingData(clock)).next).toBeNull(); // hepsi taslak
    const actor = await actorOf(org.id);
    await updateEvent(actor, a.id, info({ name: "Jam A", status: "published", startsAt: "2027-12-20T10:00", applicationDeadline: "2027-11-24T23:59" }));
    const k = await makeUser("katilimci@example.edu.tr");
    await grant(admin.id, k.id, a.id, "participant");
    await grant(admin.id, k.id, b.id, "participant"); // b taslak: sayıya girmez
    const data = await getLandingData(clock);
    expect(data.next?.slug).toBe("jam-a");
    expect(data.stats).toEqual({ events: 1, participants: 1, instructors: 0 });
    expect(data.archive).toEqual([]);
  });
});
