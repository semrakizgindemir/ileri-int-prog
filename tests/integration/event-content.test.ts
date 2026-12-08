import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  createShowcaseItem, deleteShowcaseItem, getPublicShowcase, getPublicStages, getStages, listShowcase, MAX_SHOWCASE_PER_KIND,
  updateShowcaseItem, updateStages,
} from "@/modules/events/content-service";
import { createEvent, getTheme, listThemeHistory, restoreTheme, updateTheme } from "@/modules/events/service";
import { actorOf, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
const item = (over: Record<string, unknown> = {}) => ({ kind: "sponsor", title: "Örnek Sponsor", body: "", url: "", imageUrl: "", sortOrder: 0, isVisible: true, ...over });
const stage = (kind: string, over: Record<string, unknown> = {}) => ({ kind, startsAt: "", endsAt: "", isVisible: true, ...over });
const theme = (over: Record<string, unknown> = {}) => ({ palette: "night", font: "mono", homeLayout: "compact", heroTitle: "", logoUrl: "", coverUrl: "", backgroundUrl: "", ...over });

async function setup() {
  const admin = await makeUser("admin@example.edu.tr", { admin: true });
  const org = await makeUser("org@example.edu.tr");
  const other = await makeUser("other@example.edu.tr");
  const a = await createEvent(await actorOf(admin.id), { slug: "jam-a", name: "Jam A", year: 2027 });
  const b = await createEvent(await actorOf(admin.id), { slug: "jam-b", name: "Jam B", year: 2027 });
  await grant(admin.id, org.id, a.id, "organizer");
  await grant(admin.id, other.id, b.id, "organizer");
  return { org: await actorOf(org.id), other: await actorOf(other.id), a, b };
}

describe("aşamalar (PDF 02)", () => {
  it("dört aşama takvim + görünürlükle kaydedilir; herkese açık görünüm gizlileri ve tarihsizleri atar", async () => {
    const { org, a } = await setup();
    expect((await getStages(org, a.id)).map((s) => s.kind)).toEqual(["application", "training", "competition", "result"]);
    await updateStages(org, a.id, [
      stage("application", { startsAt: "2027-10-01T09:00", endsAt: "2027-11-24T23:59" }),
      stage("training", { startsAt: "2027-12-01T10:00", endsAt: "2027-12-10T18:00", isVisible: false }),
      stage("competition", { startsAt: "2027-12-20T10:00", endsAt: "2027-12-22T18:00" }),
    ]);
    expect((await getPublicStages(a.id)).map((s) => s.kind)).toEqual(["application", "competition"]); // gizli ve tarihsiz yok
    const app = (await getStages(org, a.id)).find((s) => s.kind === "application")!;
    expect(app.startsAt?.toISOString()).toBe("2027-10-01T06:00:00.000Z");
  });

  it("geçersiz giriş reddedilir: ters tarih, bilinmeyen tür, tekrar; yetkisiz 404", async () => {
    const { org, other, a } = await setup();
    expect((await code(updateStages(org, a.id, [stage("application", { startsAt: "2027-11-02T10:00", endsAt: "2027-11-01T10:00" })])))?.code).toBe("validation");
    expect((await code(updateStages(org, a.id, [stage("hack")])))?.code).toBe("validation");
    expect((await code(updateStages(org, a.id, [stage("training"), stage("training")])))?.code).toBe("validation");
    expect((await code(updateStages(other, a.id, [stage("training")])))?.code).toBe("not_found");
    expect((await code(getStages(other, a.id)))?.code).toBe("not_found");
    await expect(db().execute(sql`insert into event_stages (event_id, kind, starts_at, ends_at) values (${a.id}, 'training', now(), now() - interval '1 day')`)).rejects.toThrow();
  });
});

describe("vitrin içeriği: sponsor, eğitmen, organizatör, SSS (PDF 02)", () => {
  it("ekleme/güncelleme/silme; herkese açık liste yalnızca görünürleri sıralı verir", async () => {
    const { org, a } = await setup();
    const s2 = await createShowcaseItem(org, a.id, item({ title: "İkinci", sortOrder: 2 }));
    await createShowcaseItem(org, a.id, item({ title: "Birinci", sortOrder: 1, url: "https://example.com" }));
    await createShowcaseItem(org, a.id, item({ title: "Gizli", isVisible: false }));
    await createShowcaseItem(org, a.id, item({ kind: "faq", title: "Nasıl başvurulur?", body: "Panelden." }));
    const pub = await getPublicShowcase(a.id);
    expect(pub.sponsor.map((i) => i.title)).toEqual(["Birinci", "İkinci"]);
    expect(pub.faq).toHaveLength(1);
    expect(pub.instructor).toEqual([]);
    expect((await listShowcase(org, a.id)).length).toBe(4); // yönetici gizliyi de görür
    await updateShowcaseItem(org, s2.id, { title: "Yeni Ad", body: "", url: "", imageUrl: "", sortOrder: 0, isVisible: true });
    expect((await getPublicShowcase(a.id)).sponsor[0]!.title).toBe("Yeni Ad");
    await deleteShowcaseItem(org, s2.id);
    expect((await listShowcase(org, a.id)).length).toBe(3);
  });

  it("doğrulama: SSS yanıtı zorunlu, https dışı adres reddedilir (uygulama + veritabanı), tür geçersizse red", async () => {
    const { org, a } = await setup();
    expect((await code(createShowcaseItem(org, a.id, item({ kind: "faq", title: "Soru?", body: "" }))))?.code).toBe("validation");
    expect((await code(createShowcaseItem(org, a.id, item({ url: "javascript:alert(1)" }))))?.code).toBe("validation");
    expect((await code(createShowcaseItem(org, a.id, item({ imageUrl: "http://example.com/a.png" }))))?.code).toBe("validation");
    expect((await code(createShowcaseItem(org, a.id, item({ kind: "admin" }))))?.code).toBe("validation");
    expect((await code(createShowcaseItem(org, a.id, item({ title: "  " }))))?.code).toBe("validation");
    await expect(db().execute(sql`insert into event_showcase_items (event_id, kind, title, url) values (${a.id}, 'sponsor', 'x', 'javascript:alert(1)')`)).rejects.toThrow();
    await expect(db().execute(sql`insert into event_showcase_items (event_id, kind, title) values (${a.id}, 'faq', 'yanitsiz')`)).rejects.toThrow();
  });

  it("yetki: başka etkinliğin organizatörü ekleyemez/değiştiremez/silemez; kayıt kimliği başka etkinlikte de işe yaramaz (IDOR)", async () => {
    const { org, other, a, b } = await setup();
    const mine = await createShowcaseItem(org, a.id, item());
    expect((await code(createShowcaseItem(other, a.id, item())))?.code).toBe("not_found");
    expect((await code(updateShowcaseItem(other, mine.id, { title: "Ele geçirildi", body: "", url: "", imageUrl: "", sortOrder: 0, isVisible: true })))?.code).toBe("not_found");
    expect((await code(deleteShowcaseItem(other, mine.id)))?.code).toBe("not_found");
    expect((await code(deleteShowcaseItem(org, "not-a-uuid")))?.code).toBe("not_found");
    expect((await code(listShowcase(other, a.id)))?.code).toBe("not_found");
    expect((await listShowcase(org, a.id))[0]!.title).toBe("Örnek Sponsor");
    expect((await listShowcase(other, b.id)).length).toBe(0);
  });

  it("tür başına üst sınır; eşzamanlı eklemeler sınırı aşmaz", async () => {
    const { org, a } = await setup();
    await Promise.all(Array.from({ length: MAX_SHOWCASE_PER_KIND + 8 }, (_, i) => createShowcaseItem(org, a.id, item({ title: `S${i}` })).catch(() => null)));
    expect((await listShowcase(org, a.id)).length).toBe(MAX_SHOWCASE_PER_KIND);
    expect((await code(createShowcaseItem(org, a.id, item())))?.code).toBe("validation");
    await createShowcaseItem(org, a.id, item({ kind: "faq", title: "Soru", body: "Yanıt" })); // başka tür etkilenmez
  });
});

describe("tema geçmişi korunur (PDF 02: geçmiş temalar)", () => {
  it("her kayıt yeni sürüm ekler; geri yükleme eski değeri yeni sürüm olarak uygular; geçmiş değiştirilemez", async () => {
    const { org, a } = await setup();
    await updateTheme(org, a.id, theme({ palette: "night" }));
    await updateTheme(org, a.id, theme({ palette: "retro", backgroundUrl: "https://example.com/bg.png" }));
    const hist = await listThemeHistory(org, a.id);
    expect(hist.map((h) => h.palette)).toEqual(["retro", "night"]); // yeniden eskiye
    expect((await getTheme(a.id)).backgroundUrl).toBe("https://example.com/bg.png");

    await restoreTheme(org, a.id, hist[1]!.id);
    expect(await getTheme(a.id)).toMatchObject({ palette: "night", backgroundUrl: null });
    expect((await listThemeHistory(org, a.id)).length).toBe(3); // silinmedi, eklendi

    await expect(db().execute(sql`update event_theme_versions set palette = 'poster'`)).rejects.toThrow();
    await expect(db().execute(sql`delete from event_theme_versions`)).rejects.toThrow();
  });

  it("başka etkinliğin sürümü geri yüklenemez (IDOR); yetkisiz 404", async () => {
    const { org, other, a, b } = await setup();
    await updateTheme(other, b.id, theme({ palette: "retro" }));
    const foreign = (await listThemeHistory(other, b.id))[0]!;
    expect((await code(restoreTheme(org, a.id, foreign.id)))?.code).toBe("not_found");
    expect((await code(restoreTheme(other, a.id, foreign.id)))?.code).toBe("not_found");
    expect((await code(listThemeHistory(other, a.id)))?.code).toBe("not_found");
    expect((await getTheme(a.id)).palette).toBe("poster");
  });
});
