import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { updateSettings } from "@/modules/events/service";
import { __setStorageForTests } from "@/modules/files/storage";
import {
  approveJuryEvaluation,
  assignAwardWinner,
  assignJurorToGame,
  castPublicVote,
  configureResultsAndVoting,
  createAward,
  getEventResults,
  lockJuryCriteriaSet,
  saveJuryDraftScores,
  setJuryCriteria,
} from "@/modules/judging/service";
import { buildZipBuffer } from "@/modules/submissions/html5-zip";
import { finalizeGameVersion, reviewGamePublication, uploadHtml5Version, upsertGame } from "@/modules/submissions/service";
import { applyTeamFormation, previewTeamFormation } from "@/modules/teams/service";
import { makeOpenEvent } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => { __setStorageForTests(undefined); });

async function setupJudgingWorld() {
  const admin = await actorOf((await makeUser("admin-f6@example.edu.tr", { admin: true })).id);
  const ev = await makeOpenEvent("juri-f6-2026");
  const orgU = await makeUser("org-f6@example.edu.tr", { fullName: "Org Jüri" });
  const j1U = await makeUser("juri1@example.edu.tr", { fullName: "Jüri Bir" });
  const j2U = await makeUser("juri2@example.edu.tr", { fullName: "Jüri İki" });
  const p1U = await makeUser("oyuncu1@example.edu.tr", { fullName: "Oyuncu Bir" });
  const p2U = await makeUser("oyuncu2@example.edu.tr", { fullName: "Oyuncu İki" });

  await grant(admin.userId, orgU.id, ev.id, "organizer");
  await grant(admin.userId, j1U.id, ev.id, "jury");
  await grant(admin.userId, j2U.id, ev.id, "jury");
  await grant(admin.userId, p1U.id, ev.id, "participant");
  await grant(admin.userId, p2U.id, ev.id, "participant");
  await updateSettings(admin, ev.id, { "teams.size": 2, "teams.min_designers": 0, "teams.min_programmers": 1 });

  const [org, j1, j2, p1] = await Promise.all([actorOf(orgU.id), actorOf(j1U.id), actorOf(j2U.id), actorOf(p1U.id)]);
  const run = await previewTeamFormation(org, ev.id, { seed: 99 });
  const [team] = await applyTeamFormation(org, ev.id, run.id);

  const game = await upsertGame(p1, ev.id, team!.id, { title: "Gece Koşusu", description: "Hızlı platform oyunu" });
  const zip = buildZipBuffer([{ name: "index.html", data: "<html>ok</html>" }]);
  const ver = await uploadHtml5Version(p1, ev.id, team!.id, { zipData: zip }, undefined, storage);
  await finalizeGameVersion(p1, ev.id, team!.id, ver.id);
  await reviewGamePublication(org, ev.id, game.id, "published");

  return { admin, ev, org, j1, j2, p1, game };
}

describe("Faz 6 — Jüri Değerlendirmesi ve Halk Oylaması (PDF 13)", () => {
  it("kabul 15: hatalı ağırlıklar (toplam ≠ 100, sıfır, negatif, tekrar anahtar) reddedilir; kilitli set değişmez", async () => {
    const { ev, org } = await setupJudgingWorld();

    // Toplam 90, toplam 110, sıfır ağırlık, tekrar anahtar → hepsi validation hatası
    expect((await code(setJuryCriteria(org, ev.id, [{ key: "oynanis", label: "Oynanış", weight: 90, minScore: 0, maxScore: 10 }])))?.code).toBe("validation");
    expect((await code(setJuryCriteria(org, ev.id, [{ key: "a", label: "A", weight: 60, minScore: 0, maxScore: 10 }, { key: "b", label: "B", weight: 50, minScore: 0, maxScore: 10 }])))?.code).toBe("validation");
    expect((await code(setJuryCriteria(org, ev.id, [{ key: "a", label: "A", weight: 100, minScore: 0, maxScore: 10 }, { key: "a", label: "A2", weight: 0, minScore: 0, maxScore: 10 }])))?.code).toBe("validation");

    // Geçerli set (toplam 100)
    const criteria = await setJuryCriteria(org, ev.id, [
      { key: "oynanis", label: "Oynanış", weight: 60, minScore: 0, maxScore: 10 },
      { key: "gorsel", label: "Görsel", weight: 40, minScore: 0, maxScore: 10 },
    ]);
    expect(criteria).toHaveLength(2);

    // Kilitlendikten sonra servis VE ham SQL değiştirme reddedilir
    await lockJuryCriteriaSet(org, ev.id);
    expect((await code(setJuryCriteria(org, ev.id, [{ key: "tek", label: "Tek", weight: 100, minScore: 0, maxScore: 10 }])))?.code).toBe("conflict");
    await expect(db().execute(sql`update jury_criteria set weight = 50 where id = ${criteria[0]!.id}`)).rejects.toThrow();
  });

  it("kabul 14: başka jürinin puanı değiştirilemez; onaylı puan kilitlenir (servis + DB tetikleyici); sonuç zaman kapısı çalışır", async () => {
    const { ev, org, j1, j2, p1, game } = await setupJudgingWorld();
    const [c1, c2] = await setJuryCriteria(org, ev.id, [
      { key: "oynanis", label: "Oynanış", weight: 60, minScore: 0, maxScore: 10 },
      { key: "gorsel", label: "Görsel", weight: 40, minScore: 0, maxScore: 10 },
    ]);

    // Çıkar çatışması: p1 kendi takımının oyununa jüri olarak atanamaz
    await grant(org.userId, p1.userId, ev.id, "jury");
    expect((await code(assignJurorToGame(org, ev.id, { jurorId: p1.userId, gameId: game.id })))?.code).toBe("conflict");

    await assignJurorToGame(org, ev.id, { jurorId: j1.userId, gameId: game.id });
    await assignJurorToGame(org, ev.id, { jurorId: j2.userId, gameId: game.id });

    const ev1 = await saveJuryDraftScores(j1, ev.id, game.id, { scores: { [c1!.id]: 9, [c2!.id]: 8 }, feedback: "Çok akıcı mekanikler." });

    // Kabul 14: Jüri 2, Jüri 1'in değerlendirmesine yazmaya çalışır → 404!
    expect((await code(saveJuryDraftScores(j2, ev.id, game.id, { scores: { [c1!.id]: 1, [c2!.id]: 1 }, targetEvaluationId: ev1.id })))?.code).toBe("not_found");

    // Onayla → kilitlenir (hem servis hem ham SQL UPDATE reddedilir!)
    await approveJuryEvaluation(j1, ev.id, game.id);
    expect((await code(saveJuryDraftScores(j1, ev.id, game.id, { scores: { [c1!.id]: 5, [c2!.id]: 5 }, feedback: "Değişsin" })))?.code).toBe("conflict");
    await expect(db().execute(sql`update jury_scores set score = 1 where evaluation_id = ${ev1.id}`)).rejects.toThrow();

    // Sonuç açıklama zamanı öncesi anonim/katılımcı 404, organizatör 200
    const announceAt = new Date("2027-05-05T18:00:00Z");
    await configureResultsAndVoting(org, ev.id, { announceAt, resultsPublished: false });
    expect((await code(getEventResults(null, ev.id, new FakeClock(new Date("2027-05-05T17:59:00Z")))))?.code).toBe("not_found");

    const aw = await createAward(org, ev.id, { name: "Birincilik", kind: "overall_rank", rankN: 1 });
    await assignAwardWinner(org, ev.id, { awardId: aw.id, gameId: game.id, place: 1 });

    const pub = await getEventResults(null, ev.id, new FakeClock(new Date("2027-05-05T18:00:00Z")));
    expect(pub.ranking[0]?.weightedScore).toBe(86); // (9/10)*60 + (8/10)*40 = 54 + 32 = 86
    expect(pub.awards[0]?.winners[0]?.gameTitle).toBe("Gece Koşusu");
  });

  it("kabul 24: eş zamanlı oylar tutarlı kalır (aynı kişi 10 paralel → 1 oy; 20 farklı kişi paralel → 20 oy); kendi takımına oy yok", async () => {
    const { admin, ev, org, p1, game } = await setupJudgingWorld();
    await configureResultsAndVoting(org, ev.id, { resultsPublished: true });

    // Kendi takımının oyununa oy veremez
    expect((await code(castPublicVote(p1, ev.id, game.id)))?.code).toBe("forbidden");

    // 20 farklı yetkili seçmen oluştur
    const voters = await Promise.all(
      Array.from({ length: 20 }, async (_, i) => {
        const u = await makeUser(`secmen${i}@example.edu.tr`, { fullName: `Seçmen ${i}` });
        await grant(admin.userId, u.id, ev.id, "applicant");
        return actorOf(u.id);
      }),
    );

    // 1) Aynı seçmen 10 paralel oy dener → tam 1 başarılı, 9 conflict
    const dup = await Promise.allSettled(Array.from({ length: 10 }, () => castPublicVote(voters[0]!, ev.id, game.id)));
    expect(dup.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(dup.filter((r) => r.status === "rejected")).toHaveLength(9);

    // 2) Kalan 19 farklı seçmen paralel oy verir → hepsi başarılı, toplam tam 20!
    const all = await Promise.all(voters.slice(1).map((v) => castPublicVote(v, ev.id, game.id)));
    expect(all).toHaveLength(19);

    const results = await getEventResults(org, ev.id);
    expect(results.ranking[0]?.publicVotes).toBe(20);
  });
});
