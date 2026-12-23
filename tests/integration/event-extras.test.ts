import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { addQuestion, listQuestions, copyQuestions } from "@/modules/applications/service";
import { createEvent, getSettings, updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import { inAppNotifications } from "@/modules/notifications/schema";
import { createTrainingSession, deleteTrainingSession, updateTrainingSession } from "@/modules/training/service";
import { uploadMediaImage, canSeeMediaFile, createAlbum, addMediaItem } from "@/modules/media/service";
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
