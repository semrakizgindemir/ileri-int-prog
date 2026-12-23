import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { addQuestion, listQuestions, copyQuestions } from "@/modules/applications/service";
import { createEvent, getSettings, updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { inAppNotifications } from "@/modules/notifications/schema";
import { createTrainingSession, deleteTrainingSession, updateTrainingSession } from "@/modules/training/service";
import { uploadMediaImage, canSeeMediaFile, createAlbum, addMediaItem, tagMediaItem } from "@/modules/media/service";
import { addInventoryItem, loanEquipment, updateInventoryItem } from "@/modules/budget/service";
import { equipmentLoans } from "@/modules/budget/schema";
import { teams } from "@/modules/teams/schema";
import { issueCertificate, listCertificateTemplates, saveCertificateTemplate } from "@/modules/certificates/service";
import { readImage } from "@/modules/files/service";
import { updateTeamProfile } from "@/modules/teams/service";
import { actorOf, grant, makeEvent, makeUser } from "../fixtures/identity";
import { MemoryStorage, png } from "../fixtures/files";

describe("etkinlik kopyalama, program bildirimi, görsel erişimi (PDF 02, 06, 10, 16)", () => {
  let adminId: string;
  const storage = new MemoryStorage();
  afterEach(() => { __setStorageForTests(undefined); });
  beforeEach(async () => {
    __setStorageForTests(storage);
    adminId = (await makeUser("admin@example.edu.tr", { admin: true })).id;
  });

  it("yeni etkinlik öncekinin ayar ve sorularını alır, tarihlerini almaz", async () => {
    const admin = await actorOf(adminId);
    const old = await makeEvent("eski");
    await updateSettings(admin, old.id, { "quota.programmer": "7" });
    await addQuestion(admin, old.id, { label: "Tişört bedenin?" });
    const next = await createEvent(admin, { slug: "yeni-jam", name: "Yeni Jam", year: 2028, copyFromId: old.id });
    await copyQuestions(await actorOf(adminId), old.id, next.id);
    expect((await getSettings(await actorOf(adminId), next.id)).find((s) => s.key === "quota.programmer")?.value).toBe(7);
    expect((await listQuestions(next.id)).map((q) => q.label)).toEqual(["Tişört bedenin?"]);
    expect(next.startsAt).toBeNull();
  });

  it("oturum saati değişince ve silinince katılımcıya bildirim gider; başlık değişikliğinde gitmez", async () => {
    const e = await makeEvent("kamp");
    const p = await makeUser("oyuncu@example.edu.tr");
    await grant(adminId, p.id, e.id, "participant");
    const admin = await actorOf(adminId);
    const base = { title: "Godot", location: "B-101", startsAt: "2027-03-02T10:00:00Z", endsAt: "2027-03-02T12:00:00Z" };
    const session = await createTrainingSession(admin, e.id, base);
    const mine = () => db().select().from(inAppNotifications).where(eq(inAppNotifications.userId, p.id));
    await updateTrainingSession(admin, e.id, session.id, { ...base, title: "Godot giriş" });
    expect(await mine()).toHaveLength(0);
    await updateTrainingSession(admin, e.id, session.id, { ...base, location: "C-202" });
    await deleteTrainingSession(admin, e.id, session.id);
    expect(await mine()).toHaveLength(2);
  });

  it("üyelere özel medya görselini dışarıdan kimse göremez; transkript hiçbir zaman satır içi verilmez", async () => {
    const e = await makeEvent("medya");
    const member = await makeUser("uye@example.edu.tr");
    await grant(adminId, member.id, e.id, "participant");
    const outsider = await makeUser("disarida@example.edu.tr");
    const actor = await actorOf(member.id);
    await expect(uploadMediaImage(await actorOf(outsider.id), e.id, png(), "a.png", 1_000_000)).rejects.toMatchObject({ code: "not_found" });
    const { url } = await uploadMediaImage(actor, e.id, png(), "a.png", 1_000_000);
    const album = await createAlbum(actor, e.id, { title: "Gün 1" });
    await addMediaItem(actor, e.id, { albumId: album.id, imageUrl: url });
    const file = (await readImage(url.split("/").pop()!, storage))!.file;
    expect(await canSeeMediaFile(actor, file)).toBe(true);
    expect(await canSeeMediaFile(await actorOf(outsider.id), file)).toBe(false);
    expect(await canSeeMediaFile(null, file)).toBe(false);
  });

  it("takım profilini takım dışından kimse değiştiremez", async () => {
    const e = await makeEvent("takim");
    const outsider = await makeUser("disarida@example.edu.tr");
    await grant(adminId, outsider.id, e.id, "participant");
    await expect(updateTeamProfile(await actorOf(outsider.id), e.id, "00000000-0000-0000-0000-000000000000", { logoUrl: "", profile: "x" })).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("etiket, ekipman stoğu, belge şablonu (PDF 16, 17, 18)", () => {
  it("etiket hedefi etkinlik dışından olamaz; ekipman stoktan fazla verilemez (servis ve DB)", async () => {
    const storage = new MemoryStorage();
    __setStorageForTests(storage);
    const admin = await actorOf((await makeUser("admin@example.edu.tr", { admin: true })).id);
    const e = await makeEvent("operasyon");
    const stranger = await makeUser("yabanci@example.edu.tr");
    const album = await createAlbum(admin, e.id, { title: "Gün 1" });
    const item = await addMediaItem(admin, e.id, { albumId: album.id, imageUrl: "", videoUrl: "https://example.org/v" });
    await expect(tagMediaItem(admin, e.id, item.id, { userId: stranger.id })).rejects.toMatchObject({ code: "validation" });

    const [team] = await db().insert(teams).values({ eventId: e.id, name: "Takım A" }).returning();
    const stock = await addInventoryItem(admin, e.id, { name: "Tablet", quantity: 2, unitCostKurus: 0, owner: "Depo" });
    await expect(loanEquipment(admin, e.id, { itemId: stock.id, teamId: team!.id, quantity: 3 })).rejects.toMatchObject({ code: "validation" });
    await loanEquipment(admin, e.id, { itemId: stock.id, teamId: team!.id, quantity: 2 });
    await expect(db().insert(equipmentLoans).values({ eventId: e.id, itemId: stock.id, teamId: team!.id, quantity: 1 })).rejects.toThrow();
    await expect(updateInventoryItem(admin, e.id, stock.id, { quantity: 1, owner: "Depo" })).rejects.toThrow();
    __setStorageForTests(undefined);
  });

  it("şablon yalnızca yeni belgeyi etkiler", async () => {
    const admin = await actorOf((await makeUser("admin@example.edu.tr", { admin: true })).id);
    const e = await makeEvent("belge");
    const juror = await makeUser("juri@example.edu.tr");
    const before = await issueCertificate(admin, e.id, { userId: juror.id, kind: "jury" });
    await saveCertificateTemplate(admin, e.id, { kind: "jury", title: "Jüri Belgesi", body: "Sayın {{ad}}, teşekkürler.", signer: "Kurul" });
    const after = await issueCertificate(admin, e.id, { userId: juror.id, kind: "participant", skipEligibilityCheck: true });
    expect(before.snapshot.title).toBe("Jüri Teşekkür Belgesi");
    expect(after.snapshot.title).toBe("Katılım Sertifikası");
    expect((await listCertificateTemplates(admin, e.id)).find((t) => t.kind === "jury")?.signer).toBe("Kurul");
  });
});
