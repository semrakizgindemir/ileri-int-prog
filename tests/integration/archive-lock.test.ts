import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { issueOffer } from "@/modules/admissions/service";
import { addInventoryItem, recordExpense, updateInventoryItem, updateSponsorStatus, voidExpense } from "@/modules/budget/service";
import { saveMyCreativeInput } from "@/modules/creative/service";
import { createShowcaseItem, deleteShowcaseItem, updateShowcaseItem, updateStages } from "@/modules/events/content-service";
import { events } from "@/modules/events/schema";
import type { Actor } from "@/modules/identity/authorization";
import { eventMemberships } from "@/modules/identity/schema";
import { assignMemberByEmail, removeMember } from "@/modules/identity/service";
import { assignAwardWinner, configureResultsAndVoting, createAward, lockJuryCriteriaSet, removeJurorAssignment } from "@/modules/judging/service";
import { commentMediaItem, likeMediaItem } from "@/modules/media/service";
import { createAnnouncement } from "@/modules/notifications/announcements";
import { setUserHourlyRate, upsertPayrollEntry } from "@/modules/payroll/service";
import { autoAssignSelection, createCriterion, deleteCriterion, refreshGithubSnapshot, saveEvaluation, setManualDecision, verifyStudentStatus } from "@/modules/selection/service";
import { addTrainingMaterial, askTrainingQuestion, deleteTrainingMaterial, removeSessionInstructor, submitTrainingFeedback } from "@/modules/training/service";
import { makeOpenEvent } from "../fixtures/applications";
import { actorOf, grant, makeUser } from "../fixtures/identity";

/** PDF 18: arşivlenmiş etkinliğin kaydı değişmez. Her yazma işlemi yetkiden hemen sonra, girdiye bakmadan durmalı. */
describe("arşivlenmiş etkinlik salt okunurdur", () => {
  let a: Actor, ev: string, showcase: string, membership: string, email: string;
  const id = randomUUID();

  async function setup() {
    const admin = await makeUser("arsiv-admin@example.edu.tr", { admin: true }), u = await makeUser("arsiv-org@example.edu.tr"), other = await makeUser("arsiv-egitmen@example.edu.tr");
    ev = (await makeOpenEvent("arsiv-kilit")).id; email = other.email;
    await grant(admin.id, u.id, ev, "organizer"); await grant(admin.id, u.id, ev, "participant"); await grant(admin.id, other.id, ev, "instructor");
    a = await actorOf(u.id);
    showcase = (await createShowcaseItem(a, ev, { kind: "faq", title: "Soru", body: "Yanıt", url: "", imageUrl: "", sortOrder: 0, isVisible: true })).id;
    membership = (await db().select().from(eventMemberships).where(eq(eventMemberships.userId, other.id)))[0]!.id;
    await db().update(events).set({ status: "archived" }).where(eq(events.id, ev));
  }

  const ops: Record<string, () => Promise<unknown>> = {
    "seçim: kriter ekle": () => createCriterion(a, ev, {}), "seçim: kriter sil": () => deleteCriterion(a, ev, id),
    "seçim: öğrenci durumu": () => verifyStudentStatus(a, ev, id, {}), "seçim: puan": () => saveEvaluation(a, ev, id, {}),
    "seçim: GitHub özeti": () => refreshGithubSnapshot(a, ev, id), "seçim: otomatik sıralama": () => autoAssignSelection(a, ev), "seçim: elle karar": () => setManualDecision(a, ev, id, {}),
    "kabul: davet": () => issueOffer(a, ev, id),
    "etkinlik: aşamalar": () => updateStages(a, ev, []), "vitrin: ekle": () => createShowcaseItem(a, ev, {}), "vitrin: düzenle": () => updateShowcaseItem(a, showcase, {}), "vitrin: sil": () => deleteShowcaseItem(a, showcase),
    "jüri: kilitle": () => lockJuryCriteriaSet(a, ev), "jüri: atama kaldır": () => removeJurorAssignment(a, ev, id), "jüri: sonuç takvimi": () => configureResultsAndVoting(a, ev, {}),
    "jüri: ödül": () => createAward(a, ev, { name: "Ödül", kind: "special" }), "jüri: ödül sahibi": () => assignAwardWinner(a, ev, { awardId: id, gameId: id }),
    "yaratıcı girdi": () => saveMyCreativeInput(a, ev, { concepts: [], colors: [], sentence: "" }),
    "eğitim: eğitmen çıkar": () => removeSessionInstructor(a, ev, id, id), "eğitim: materyal": () => addTrainingMaterial(a, ev, id, {}), "eğitim: materyal sil": () => deleteTrainingMaterial(a, ev, id, id),
    "eğitim: soru": () => askTrainingQuestion(a, ev, id, {}), "eğitim: geri bildirim": () => submitTrainingFeedback(a, ev, id, {}),
    "bütçe: gider": () => recordExpense(a, ev, {}), "bütçe: gider iptali": () => voidExpense(a, ev, id, ""), "bütçe: sponsor durumu": () => updateSponsorStatus(a, ev, id, ""),
    "bütçe: envanter": () => addInventoryItem(a, ev, {}), "bütçe: envanter düzenle": () => updateInventoryItem(a, ev, id, {}),
    "ücret: tarife": () => setUserHourlyRate(a, ev, {}), "ücret: hakediş": () => upsertPayrollEntry(a, ev, {}),
    "duyuru": () => createAnnouncement(a, ev, {}), "medya: beğeni": () => likeMediaItem(a, ev, id), "medya: yorum": () => commentMediaItem(a, ev, id, ""),
    "üye: ekle": () => assignMemberByEmail(a, { email, eventId: ev, role: "jury" }), "üye: çıkar": () => removeMember(a, membership),
  };
  it("her yazma işlemi durur", async () => {
    await setup();
    const open: string[] = [];
    for (const [name, run] of Object.entries(ops)) {
      const e = await run().then(() => "kaydedildi", (x: unknown) => (x instanceof AppError ? x.message : String(x)));
      if (!e.startsWith("Arşivlenmiş")) open.push(`${name}: ${e}`);
    }
    expect(open).toEqual([]);
  });
});
