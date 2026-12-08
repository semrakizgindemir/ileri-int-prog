import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { admissionOffers } from "@/modules/admissions/schema";
import { issueOffer } from "@/modules/admissions/service";
import { applications, departments, faculties } from "@/modules/applications/schema";
import { updateSettings } from "@/modules/events/service";
import { files } from "@/modules/files/schema";
import { eventMemberships, users } from "@/modules/identity/schema";
import { castPublicVote } from "@/modules/judging/service";
import { publicVotes } from "@/modules/judging/schema";
import { getEventReport } from "@/modules/reports/service";
import { applicationEvaluations } from "@/modules/selection/schema";
import { autoAssignSelection, listApplicationsForReview } from "@/modules/selection/service";
import { games } from "@/modules/submissions/schema";
import { teams } from "@/modules/teams/schema";
import { makeOpenEvent } from "../fixtures/applications";
import { actorOf, FakeClock, grant, makeUser } from "../fixtures/identity";

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!;
}

async function countPoolQueries<T>(fn: () => Promise<T>): Promise<{ result: T; queryCount: number; durationMs: number }> {
  const g = globalThis as unknown as { __pool?: { query: (...args: unknown[]) => unknown } };
  // Havuzu başlat
  db();
  const pool = g.__pool!;
  let queryCount = 0;
  const origQuery = pool.query.bind(pool);
  pool.query = ((...args: unknown[]) => {
    queryCount += 1;
    return origQuery(...args);
  }) as typeof pool.query;
  const t0 = performance.now();
  try {
    const result = await fn();
    return { result, queryCount, durationMs: performance.now() - t0 };
  } finally {
    pool.query = origQuery;
  }
}

describe("Faz 9.2 — Performans, N+1 Bütçesi, EXPLAIN ANALYZE ve 100 Paralel Yük Testleri", () => {
  it("2000 başvuru / 400 katılımcı / 100 oyun ölçeğinde sıralama <3s, liste <300ms, rapor <500ms ve N+1 yok", async () => {
    const admin = await actorOf((await makeUser("admin-perf@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("perf-scale-2026");
    const orgU = await makeUser("org-perf@example.edu.tr", { fullName: "Org Perf" });
    await grant(admin.userId, orgU.id, ev.id, "organizer");
    const org = await actorOf(orgU.id);

    // 4 fakülte + 4 bölüm
    const facRows = await db()
      .insert(faculties)
      .values([
        { name: "Mühendislik Fakültesi", sortOrder: 1 },
        { name: "Fen-Edebiyat Fakültesi", sortOrder: 2 },
        { name: "Güzel Sanatlar Fakültesi", sortOrder: 3 },
        { name: "İİBF", sortOrder: 4 },
      ])
      .returning();
    const depRows = await db()
      .insert(departments)
      .values(facRows.map((f, i) => ({ facultyId: f.id, name: `Bölüm ${i + 1}`, sortOrder: i + 1 })))
      .returning();

    // 2000 kullanıcı + 2000 transkript meta + 2000 başvuru + 2000 değerlendirme (toplu batch ekleme)
    const TOTAL_APPS = 2000;
    const userIds: string[] = [];
    const fileIds: string[] = [];
    const appIds: string[] = [];
    const userBatch = [];
    const fileBatch = [];
    const appBatch = [];
    const evalBatch = [];

    for (let i = 0; i < TOTAL_APPS; i++) {
      const uid = randomUUID();
      const fid = randomUUID();
      const aid = randomUUID();
      userIds.push(uid);
      fileIds.push(fid);
      appIds.push(aid);

      userBatch.push({
        id: uid,
        email: `perf-u-${i}@example.edu.tr`,
        fullName: `Aday ${i}`,
        isActive: true,
        isSystemAdmin: false,
      });
      fileBatch.push({
        id: fid,
        ownerUserId: uid,
        eventId: ev.id,
        purpose: "transcript",
        originalName: `transkript-${i}.pdf`,
        detectedType: "pdf",
        mimeType: "application/pdf",
        sizeBytes: 12000,
        sha256: i.toString(16).padStart(64, "0"),
        storageKey: randomUUID(),
      });
      const facIdx = i % 4;
      appBatch.push({
        id: aid,
        eventId: ev.id,
        userId: uid,
        status: "submitted",
        studentStatus: "verified",
        fullName: `Aday ${i}`,
        studentNo: String(202400000 + i),
        phone: "05550000000",
        facultyId: facRows[facIdx]!.id,
        departmentId: depRows[facIdx]!.id,
        grade: (i % 5) + 1,
        gpa: ((2.2 + (i % 18) * 0.1).toFixed(2)),
        category: i % 3 === 0 ? "designer" : "programmer",
        transcriptFileId: fid,
      });
      evalBatch.push({
        applicationId: aid,
        evaluatorUserId: orgU.id,
        scores: { teknik: 60 + (i % 40) },
        totalScore: (60 + (i % 40)).toFixed(2),
      });
    }

    for (let i = 0; i < TOTAL_APPS; i += 500) {
      await db().insert(users).values(userBatch.slice(i, i + 500));
      await db().insert(files).values(fileBatch.slice(i, i + 500));
      await db().insert(applications).values(appBatch.slice(i, i + 500));
      await db().insert(applicationEvaluations).values(evalBatch.slice(i, i + 500));
    }

    // 400 katılımcı + 100 takım + 100 oyun
    await db()
      .insert(eventMemberships)
      .values(userIds.slice(0, 400).map((uid) => ({ userId: uid, eventId: ev.id, role: "participant" as const })));
    const teamBatch = Array.from({ length: 100 }, (_, i) => ({ id: randomUUID(), eventId: ev.id, name: `Takım ${i + 1}` }));
    await db().insert(teams).values(teamBatch);
    await db()
      .insert(games)
      .values(
        teamBatch.map((t, i) => ({
          eventId: ev.id,
          teamId: t.id,
          slug: `perf-game-${i}`,
          title: `Oyun ${i + 1}`,
          description: "Performans testi oyunu.",
          status: i < 80 ? "published" : "submitted",
        })),
      );

    await db().execute(sql`ANALYZE applications, application_evaluations, event_memberships, games, teams`);

    // 1) Otomatik sınıf-adil sıralama ve 2000 karar yazımı (< 3000 ms)
    const assignRun = await countPoolQueries(() => autoAssignSelection(org, ev.id));
    expect(assignRun.result.accepted + assignRun.result.waitlisted + assignRun.result.rejected).toBe(TOTAL_APPS);
    expect(assignRun.durationMs).toBeLessThan(3000);
    expect(assignRun.queryCount).toBeLessThanOrEqual(25);

    // 2) 2000 başvuruluk inceleme listesi (5 koşum p95 < 300 ms, N+1 yok <= 10 sorgu)
    const listTimes: number[] = [];
    let listQueries = 0;
    for (let k = 0; k < 5; k++) {
      const m = await countPoolQueries(() => listApplicationsForReview(org, ev.id));
      expect(m.result).toHaveLength(TOTAL_APPS);
      listTimes.push(m.durationMs);
      listQueries = m.queryCount;
    }
    expect(p95(listTimes)).toBeLessThan(300);
    expect(listQueries).toBeLessThanOrEqual(10);

    // 3) Yönetim raporu (5 koşum p95 < 500 ms, N+1 yok <= 12 sorgu)
    const repTimes: number[] = [];
    let repQueries = 0;
    for (let k = 0; k < 5; k++) {
      const m = await countPoolQueries(() => getEventReport(org, ev.id));
      expect(m.result.funnel.applications).toBe(TOTAL_APPS);
      expect(m.result.funnel.confirmedParticipants).toBe(400);
      expect(m.result.funnel.publishedGames).toBe(80);
      repTimes.push(m.durationMs);
      repQueries = m.queryCount;
    }
    expect(p95(repTimes)).toBeLessThan(500);
    expect(repQueries).toBeLessThanOrEqual(12);

    // 4) EXPLAIN (ANALYZE, BUFFERS) çıktısı doğrula ve kaydetmek üzere yazdır
    const exApps = await db().execute(
      sql`EXPLAIN (ANALYZE, BUFFERS) SELECT id, status, category FROM applications WHERE event_id = ${ev.id} AND status = 'accepted'`,
    );
    const exMem = await db().execute(
      sql`EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM event_memberships WHERE event_id = ${ev.id} AND role = 'participant'`,
    );
    const planApps = exApps.rows.map((r) => (r as { "QUERY PLAN": string })["QUERY PLAN"]).join("\n");
    const planMem = exMem.rows.map((r) => (r as { "QUERY PLAN": string })["QUERY PLAN"]).join("\n");
    expect(planApps).toMatch(/Index|Bitmap/);
    expect(planMem).toMatch(/Index|Bitmap|Aggregate/);

    process.stdout.write(
      `\n[PERF-METRICS] autoAssign=${assignRun.durationMs.toFixed(1)}ms (${assignRun.queryCount}q) | ` +
        `list2000_p95=${p95(listTimes).toFixed(1)}ms (${listQueries}q) | ` +
        `report_p95=${p95(repTimes).toFixed(1)}ms (${repQueries}q)\n` +
        `[EXPLAIN applications]\n${planApps}\n[EXPLAIN event_memberships]\n${planMem}\n`,
    );
  });

  it("100 paralel yük testi: 100×2 eşzamanlı halk oylaması (%100 tutarlı) ve 100 paralel kabulde kontenjan=15 aşılmaz", async () => {
    const admin = await actorOf((await makeUser("admin-load@example.edu.tr", { admin: true })).id);
    const ev = await makeOpenEvent("load-100-2026");
    await updateSettings(admin, ev.id, { "quota.programmer": 15 });

    const [fac] = await db().insert(faculties).values({ name: "Yük Fakültesi", sortOrder: 1 }).returning();
    const [dep] = await db().insert(departments).values({ facultyId: fac!.id, name: "Yük Bölümü", sortOrder: 1 }).returning();

    // 100 kullanıcı hazırla
    const N = 100;
    const uIds = Array.from({ length: N }, () => randomUUID());
    const fIds = Array.from({ length: N }, () => randomUUID());
    const aIds = Array.from({ length: N }, () => randomUUID());

    await db().insert(users).values(
      uIds.map((id, i) => ({ id, email: `load-u-${i}@example.edu.tr`, fullName: `Yük Adayı ${i}`, isActive: true })),
    );
    await db().insert(files).values(
      fIds.map((id, i) => ({
        id,
        ownerUserId: uIds[i]!,
        eventId: ev.id,
        purpose: "transcript",
        originalName: `t-${i}.pdf`,
        detectedType: "pdf",
        mimeType: "application/pdf",
        sizeBytes: 1000,
        sha256: (10000 + i).toString(16).padStart(64, "0"),
        storageKey: randomUUID(),
      })),
    );
    await db().insert(applications).values(
      aIds.map((id, i) => ({
        id,
        eventId: ev.id,
        userId: uIds[i]!,
        status: "accepted",
        studentStatus: "verified",
        fullName: `Yük Adayı ${i}`,
        studentNo: String(202500000 + i),
        phone: "05550000000",
        facultyId: fac!.id,
        departmentId: dep!.id,
        grade: 2,
        gpa: "3.20",
        category: "programmer",
        transcriptFileId: fIds[i]!,
      })),
    );

    // 1) 100 paralel kabul daveti (kontenjan = 15) — pg_advisory_xact_lock + DB capacity_guard ile tam 15 davet oluşur
    const now = new Date("2026-05-10T10:00:00Z");
    const clock = new FakeClock(now);
    const tAccept0 = performance.now();
    const acceptSettled = await Promise.allSettled(aIds.map((appId) => issueOffer(admin, ev.id, appId, clock)));
    const acceptMs = performance.now() - tAccept0;
    const issuedCount = acceptSettled.filter((r) => r.status === "fulfilled").length;
    expect(issuedCount).toBe(15);
    const dbOccupied = await db()
      .select({ n: sql<string>`count(*)` })
      .from(admissionOffers)
      .where(sql`${admissionOffers.eventId} = ${ev.id} and ${admissionOffers.status} in ('pending', 'confirmed')`);
    expect(Number(dbOccupied[0]!.n)).toBe(15);

    // 2) 100 paralel kullanıcı × 2 eşzamanlı halk oyu (toplam 200 paralel istek → tam 100 oy, 0 kayıp/çift)
    await db()
      .insert(eventMemberships)
      .values(uIds.map((uid) => ({ userId: uid, eventId: ev.id, role: "participant" as const })))
      .onConflictDoNothing();
    const voteTeams = await db()
      .insert(teams)
      .values(Array.from({ length: 10 }, (_, i) => ({ eventId: ev.id, name: `Oy Takımı ${i + 1}` })))
      .returning();
    const voteGames = await db()
      .insert(games)
      .values(
        voteTeams.map((t, i) => ({
          eventId: ev.id,
          teamId: t.id,
          slug: `load-vote-game-${i}`,
          title: `Oy Oyunu ${i + 1}`,
          description: "Halk oylaması yük testi.",
          status: "published",
        })),
      )
      .returning();

    const voterActors = uIds.map((uid) => ({
      userId: uid,
      isSystemAdmin: false,
      memberships: [{ eventId: ev.id, role: "participant" as const }],
    }));

    const tVote0 = performance.now();
    // Her kullanıcı aynı anda 2 kez oy vermeye çalışır (200 eşzamanlı istek)
    const voteSettled = await Promise.allSettled(
      voterActors.flatMap((a, i) => [
        castPublicVote(a, ev.id, voteGames[i % 10]!.id, clock),
        castPublicVote(a, ev.id, voteGames[(i + 1) % 10]!.id, clock),
      ]),
    );
    const voteMs = performance.now() - tVote0;
    const votedOk = voteSettled.filter((r) => r.status === "fulfilled").length;
    expect(votedOk).toBe(100);
    const dbVotes = await db()
      .select({ n: sql<string>`count(*)` })
      .from(publicVotes)
      .where(eq(publicVotes.eventId, ev.id));
    expect(Number(dbVotes[0]!.n)).toBe(100);

    process.stdout.write(
      `\n[LOAD-100] 100_parallel_offers(quota=15)=${acceptMs.toFixed(1)}ms (issued=${issuedCount}) | ` +
        `200_parallel_votes(100_users)=${voteMs.toFixed(1)}ms (votes=${votedOk})\n`,
    );
  });
});
