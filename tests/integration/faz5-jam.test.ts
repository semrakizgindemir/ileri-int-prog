import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { submitApplication } from "@/modules/applications/service";
import { listTeamCreativeInputs, saveMyCreativeInput } from "@/modules/creative/service";
import { updateSettings } from "@/modules/events/service";
import { eventStages } from "@/modules/events/schema";
import { __setStorageForTests } from "@/modules/files/storage";
import { addDevlogEntry, createTeamTask, extendSubmissionDeadline, getEffectiveDeadline, getVisibleTheme, setJamTheme, setSubmissionDeadline } from "@/modules/jam/service";
import { buildZipBuffer } from "@/modules/submissions/html5-zip";
import { finalizeGameVersion, readPublishedGameAsset, reviewGamePublication, uploadHtml5Version, upsertGame } from "@/modules/submissions/service";
import { applyTeamFormation, getMyActiveTeam, previewTeamFormation, removeTeamMember } from "@/modules/teams/service";
import { isGameHost } from "@/proxy";
import { GET as serveGameAsset } from "@/app/g/[versionId]/[...path]/route";
import { clockMid, formFor, makeFaculty, makeOpenEvent, uploadFor } from "../fixtures/applications";
import { MemoryStorage } from "../fixtures/files";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); __setStorageForTests(storage); });
afterEach(() => { __setStorageForTests(undefined); });

async function setupJamWorld() {
  const admin = await actorOf((await makeUser("admin-f5@example.edu.tr", { admin: true })).id);
  const ev = await makeOpenEvent("jam-f5-2026");
  const orgU = await makeUser("org-f5@example.edu.tr", { fullName: "Org Jam" });
  await grant(admin.userId, orgU.id, ev.id, "organizer");
  const org = await actorOf(orgU.id);
  const fac = await makeFaculty();

  const addParticipant = async (email: string, studentNo: string, category: "programmer" | "designer") => {
    const u = await makeUser(email, { fullName: `Üye ${studentNo}` });
    const fileId = await uploadFor(u.id, ev.id, storage);
    await submitApplication(await actorOf(u.id), ev.id, formFor({ facultyId: fac.faculty.id, departmentId: fac.department.id, transcriptFileId: fileId }, { studentNo, category }), clockMid());
    await grant(admin.userId, u.id, ev.id, "participant");
    return { u, actor: await actorOf(u.id) };
  };

  return { admin, ev, org, addParticipant };
}

describe("Faz 5 — Takımlar, Jam, Oyun Teslim ve HTML5 İzolasyon (PDF 10–12, 24)", () => {
  it("teslim sonu ayrıca yazılmadıysa yarışmanın bitişidir; yazılınca o geçerlidir", async () => {
    const { ev, org } = await setupJamWorld();
    const jamEnd = new Date("2027-12-22T07:00:00Z");
    await db().insert(eventStages).values({ eventId: ev.id, kind: "competition", startsAt: new Date("2027-12-20T07:00:00Z"), endsAt: jamEnd });
    expect((await getEffectiveDeadline(ev.id)).effectiveDeadline).toEqual(jamEnd);
    await setSubmissionDeadline(org, ev.id, { submissionDeadline: "2027-12-22T12:00" });
    expect((await getEffectiveDeadline(ev.id)).effectiveDeadline).toEqual(new Date("2027-12-22T09:00:00Z"));
  });

  it("kabul 10: yetersiz tasarımcıyla tutarsız takım üretilmez; yeterli olunca kurulur ve yaratıcı girdiler takıma açılır", async () => {
    const { admin, ev, org, addParticipant } = await setupJamWorld();
    const p1 = await addParticipant("p1@example.edu.tr", "202460001", "programmer");
    const p2 = await addParticipant("p2@example.edu.tr", "202460002", "programmer");
    const p3 = await addParticipant("p3@example.edu.tr", "202460003", "programmer");
    const p4 = await addParticipant("p4@example.edu.tr", "202460004", "programmer");
    const d1 = await addParticipant("d1@example.edu.tr", "202460005", "designer");

    // 5 katılımcı, size=2 → 2 takım ama yalnız 1 tasarımcı (minDesigners=1) → REDDEDİLİR, 0 taslak yazılır
    await updateSettings(admin, ev.id, { "teams.size": 2, "teams.min_designers": 1, "teams.min_programmers": 1 });
    expect((await code(previewTeamFormation(org, ev.id, { seed: 7 })))?.code).toBe("validation");
    const runs = (await db().execute(sql`select count(*)::int as n from team_formation_runs where event_id = ${ev.id}`)).rows[0] as { n: number };
    expect(runs.n).toBe(0);

    // 2. tasarımcı gelince size=3 (6/3=2 takım, 2 tasarımcı >= 2) ile 2 dengeli takım kurulur
    const d2 = await addParticipant("d2@example.edu.tr", "202460006", "designer");
    await updateSettings(admin, ev.id, { "teams.size": 3 });
    const beforeStart = new FakeClock(new Date("2027-04-01T10:00:00Z"));
    await saveMyCreativeInput(p1.actor, ev.id, { concepts: ["Saat", "Gökyüzü"], colors: ["#112233", "#445566"], sentence: "Zaman durduğunda uçan adalar." }, beforeStart);

    const run = await previewTeamFormation(org, ev.id, { seed: 7 });
    const teams = await applyTeamFormation(org, ev.id, run.id);
    expect(teams).toHaveLength(2);

    const p1Team = (await getMyActiveTeam(p1.actor, ev.id))!;
    const otherTeam = teams.find((t) => t.id !== p1Team.team.id)!;
    // Takım içi yaratıcı girdiler görünür; diğer takımınkine erişim 404
    const teamInputs = await listTeamCreativeInputs(p1.actor, ev.id, p1Team.team.id);
    expect(teamInputs.some((i) => i.userId === p1.u.id)).toBe(true);
    expect((await code(listTeamCreativeInputs(p1.actor, ev.id, otherTeam.id)))?.code).toBe("not_found");
    void p2; void p3; void p4; void d1; void d2;
  });

  it("kabul 11: yarışma teması açılış saatinden önce okunamaz; açılınca döner; organizatör önizlemesi denetlenir", async () => {
    const { ev, org, addParticipant } = await setupJamWorld();
    const part = await addParticipant("tema-p@example.edu.tr", "202460011", "programmer");
    const revealAt = new Date("2027-05-01T18:00:00Z");
    await setJamTheme(org, ev.id, { theme: "Tersine Yerçekimi", revealAt });

    const before = new FakeClock(new Date("2027-05-01T17:59:59Z"));
    expect((await getVisibleTheme(part.actor, ev.id, before)).theme).toBeNull();
    expect((await getVisibleTheme(null, ev.id, before)).theme).toBeNull();

    // Organizatör görebilir ve denetlenir
    expect((await getVisibleTheme(org, ev.id, before)).theme).toBe("Tersine Yerçekimi");
    const peeks = (await db().execute(sql`select count(*)::int as n from audit_log where action = 'jam.theme.peek'`)).rows[0] as { n: number };
    expect(peeks.n).toBe(1);

    const after = new FakeClock(new Date("2027-05-01T18:00:00Z"));
    expect((await getVisibleTheme(part.actor, ev.id, after)).theme).toBe("Tersine Yerçekimi");
  });

  it("kabul 12: ayrılan üyenin yetkileri anında güncellenir (aynı oturumla görev/devlog/teslim reddedilir)", async () => {
    const { admin, ev, org, addParticipant } = await setupJamWorld();
    const p1 = await addParticipant("ayrilan@example.edu.tr", "202460021", "programmer");
    const d1 = await addParticipant("kalan@example.edu.tr", "202460022", "designer");
    await updateSettings(admin, ev.id, { "teams.size": 2, "teams.min_designers": 1, "teams.min_programmers": 1 });

    const run = await previewTeamFormation(org, ev.id, { seed: 12 });
    const [team] = await applyTeamFormation(org, ev.id, run.id);

    // Önce yazabiliyor
    await addDevlogEntry(p1.actor, ev.id, team!.id, "İlk prototip hazır.");

    // Takımdan çıkarılır → AYNI actor nesnesiyle anında reddedilir (404)
    await removeTeamMember(org, ev.id, { userId: p1.u.id, reason: "Kendi isteğiyle ayrıldı." });
    expect((await code(addDevlogEntry(p1.actor, ev.id, team!.id, "Ayrıldıktan sonra")))?.code).toBe("not_found");
    expect((await code(createTeamTask(p1.actor, ev.id, team!.id, { title: "Yetkisiz görev" })))?.code).toBe("not_found");
    expect((await code(upsertGame(p1.actor, ev.id, team!.id, { title: "Kaçak", description: "Açıklama" })))?.code).toBe("not_found");

    // Kalan üye hâlâ yazabilir
    await expect(addDevlogEntry(d1.actor, ev.id, team!.id, "Devam ediyoruz.")).resolves.toBeDefined();
  });

  it("kabul 13 & 23: süre sonrası teslim engellenir, uzatma açar; HTML5 oyun izole origin + sandbox CSP ile sunulur", async () => {
    const { admin, ev, org, addParticipant } = await setupJamWorld();
    const p1 = await addParticipant("teslim-p@example.edu.tr", "202460031", "programmer");
    const d1 = await addParticipant("teslim-d@example.edu.tr", "202460032", "designer");
    await updateSettings(admin, ev.id, { "teams.size": 2, "teams.min_designers": 1, "teams.min_programmers": 1 });

    const run = await previewTeamFormation(org, ev.id, { seed: 13 });
    const [team] = await applyTeamFormation(org, ev.id, run.id);

    const deadline = new Date("2027-05-03T18:00:00Z");
    await setSubmissionDeadline(org, ev.id, { submissionDeadline: deadline });

    const onTime = new FakeClock(new Date("2027-05-03T17:00:00Z"));
    const game = await upsertGame(p1.actor, ev.id, team!.id, { title: "Piksel Kaçış", description: "Zamanlı HTML5 platform oyunu", engine: "Godot" }, onTime);
    const validZip = buildZipBuffer([
      { name: "index.html", data: "<!doctype html><html><body><h1>Piksel</h1></body></html>" },
      { name: "game.js", data: "window.ok = true;" },
    ]);
    const ver = await uploadHtml5Version(p1.actor, ev.id, team!.id, { zipData: validZip, notes: "v1" }, onTime, storage);

    // Kabul 13: Süre sonrası yeni teslim ve kesinleştirme reddedilir
    const late = new FakeClock(new Date("2027-05-03T18:00:01Z"));
    expect((await code(uploadHtml5Version(p1.actor, ev.id, team!.id, { zipData: validZip }, late, storage)))?.code).toBe("conflict");
    expect((await code(finalizeGameVersion(p1.actor, ev.id, team!.id, ver.id, late)))?.code).toBe("conflict");

    // Süre uzatılınca kesinleştirme yapılabilir
    await extendSubmissionDeadline(org, ev.id, { extendedDeadline: new Date("2027-05-03T20:00:00Z"), reason: "Ağ kesintisi telafisi" });
    await finalizeGameVersion(p1.actor, ev.id, team!.id, ver.id, late);

    // Yayınlanmadan önce izole uç 404 döner
    expect(await readPublishedGameAsset(ver.id, "index.html", storage)).toBeNull();

    // Organizatör yayınlar → Kabul 23: ayrı origin + sandbox CSP (allow-same-origin YOK!)
    await reviewGamePublication(org, ev.id, game.id, "published");
    const resp = await serveGameAsset(new Request("http://localhost:3001/g/x/index.html"), {
      params: Promise.resolve({ versionId: ver.id, path: ["index.html"] }),
    });
    expect(resp.status).toBe(200);
    expect(resp.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(resp.headers.get("x-content-type-options")).toBe("nosniff");
    const csp = resp.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("sandbox allow-scripts");
    expect(csp).not.toContain("allow-same-origin");
    expect(await resp.text()).toContain("Piksel");

    // Yol geçişi reddedilir (404)
    const trav = await serveGameAsset(new Request("http://localhost:3001/g/x/../secret"), {
      params: Promise.resolve({ versionId: ver.id, path: ["..", "secret.txt"] }),
    });
    expect(trav.status).toBe(404);

    // Ayrı host kontrolü (proxy)
    expect(isGameHost("localhost:3001", "http://localhost:3001")).toBe(true);
    expect(isGameHost("localhost:3000", "http://localhost:3001")).toBe(false);
    void d1;
  });
});
