import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { __resetEnvForTests, env } from "@/lib/env";
import type { AppError } from "@/lib/errors";
import { addQuestion, submitApplication } from "@/modules/applications/service";
import { applications } from "@/modules/applications/schema";
import { events } from "@/modules/events/schema";
import { demoLogin } from "@/modules/identity/demo";
import { safeNext } from "@/modules/identity/redirect";
import { sessions } from "@/modules/identity/schema";
import { setUserActive } from "@/modules/identity/service";
import { validateSession } from "@/modules/identity/session";
import { getVoteBlock } from "@/modules/judging/service";
import { render } from "@/modules/notifications/templates";
import { payrollEntries } from "@/modules/payroll/schema";
import { previewAutoAssign } from "@/modules/selection/service";
import { deleteTrainingSession } from "@/modules/training/service";
import { trainingSessions } from "@/modules/training/schema";
import { clockMid, makeOpenEvent } from "../fixtures/applications";
import { actorOf, grant, makeUser } from "../fixtures/identity";

const err = (p: Promise<unknown>) => p.then(() => null, (e: AppError) => e);
const domain = process.env.ALLOWED_EMAIL_DOMAIN;
const demo = (on: string, list = "baun.edu.tr,demo.example") => { process.env.DEMO_LOGIN = on; process.env.ALLOWED_EMAIL_DOMAIN = list; __resetEnvForTests(); };
afterEach(() => { delete process.env.DEMO_LOGIN; process.env.ALLOWED_EMAIL_DOMAIN = domain; __resetEnvForTests(); });

describe("siteyi gez: parolasız örnek giriş", () => {
  it("bayrak kapalıyken yoktur; gerçek kurulumda (demo.example yokken) açık bırakılırsa uygulama başlamaz", async () => {
    await makeUser("juri@demo.example");
    expect(await err(demoLogin("juri", null, {}))).toMatchObject({ code: "not_found" });
    demo("1", "baun.edu.tr");
    expect(() => env()).toThrow(/DEMO_LOGIN/);
  });

  it("yalnızca listedeki örnek hesap açılır, önceki oturum kapanır", async () => {
    demo("1");
    const juror = await makeUser("juri@demo.example"), admin = await makeUser("admin@demo.example", { admin: true });
    await makeUser("gercek@demo.example");
    for (const a of ["gercek", "gercek@demo.example", "", "juri@demo.example"]) expect(await err(demoLogin(a, null, {}))).toMatchObject({ code: "not_found" });
    const first = await demoLogin("juri", null, {}), second = await demoLogin("admin", first.token, {});
    expect(await validateSession(first.token)).toBeNull();
    expect(await validateSession(second.token)).toMatchObject({ userId: admin.id });
    expect(await db().select().from(sessions).where(eq(sessions.userId, juror.id))).toHaveLength(1);
  });

  it("ziyaretçi örnek hesabı kapatıp sonrakileri engelleyemez; gerçek hesap yönetilebilir", async () => {
    demo("1");
    const admin = await makeUser("admin@demo.example", { admin: true }), juror = await makeUser("juri@demo.example"), other = await makeUser("baska@demo.example");
    const a = await actorOf(admin.id);
    expect(await err(setUserActive(a, juror.id, false))).toMatchObject({ code: "conflict" });
    expect(await err(setUserActive(a, other.id, false))).toBeNull();
  });
});

describe("başvuru yolu", () => {
  it("etkinleştirme bağlantısı istenen sayfayı taşır, dış adres taşınmaz", async () => {
    const u = await makeUser("yol@example.edu.tr");
    const body = async (next?: string) => JSON.stringify(await render("activation", { userId: u.id, next }));
    expect(await body("?next=%2Fetkinlik%2Fjam%2Fbasvuru")).toContain("?next=%2Fetkinlik%2Fjam%2Fbasvuru");
    expect(await body("?next=https%3A%2F%2Fevil.example")).not.toContain("evil");
    expect(await body()).not.toContain("next=");
    expect(safeNext("//evil.example")).toBe("/panel");
  });

  it("boş formda bütün eksikler birlikte döner; seçilmeyen sınıf hazırlık sayılmaz", async () => {
    const ev = await makeOpenEvent(), admin = await makeUser("yonet@example.edu.tr", { admin: true }), u = await makeUser("bos@example.edu.tr");
    const q = await addQuestion(await actorOf(admin.id), ev.id, { label: "Neden oyun?", required: true });
    const blank = Object.fromEntries(["fullName", "studentNo", "phone", "facultyId", "departmentId", "grade", "gpa", "category", "transcriptFileId", "githubUsername", "portfolioUrl", "experience", "technologies", "motivation"].map((k) => [k, ""]));
    const e = await err(submitApplication(await actorOf(u.id), ev.id, { ...blank, answers: {} }, clockMid()));
    expect(Object.keys(e?.fields ?? {}).sort()).toEqual(["fullName", "studentNo", "phone", "facultyId", "departmentId", "grade", "gpa", "category", "transcriptFileId", `q_${q.id}`].sort());
    expect(await db().select().from(applications)).toHaveLength(0);
  });
});

describe("düğmeye basmadan önce söylenenler", () => {
  it("otomatik seçim önizlemesi hiçbir şey yazmaz ve yetkisize kapalıdır", async () => {
    const ev = await makeOpenEvent(), admin = await makeUser("on@example.edu.tr", { admin: true }), u = await makeUser("siradan@example.edu.tr");
    expect(await previewAutoAssign(await actorOf(admin.id), ev.id)).toEqual({ accepted: 0, waitlisted: 0, rejected: 0, manual: 0, unscored: 0 });
    expect(await err(previewAutoAssign(await actorOf(u.id), ev.id))).not.toBeNull();
  });

  it("biten etkinlikte oy düğmesi yerine nedeni yazılır", async () => {
    const ev = await makeOpenEvent(), id = crypto.randomUUID();
    expect(await getVoteBlock(null, ev.id, id)).toBeNull();
    await db().update(events).set({ status: "archived" }).where(eq(events.id, ev.id));
    expect(await getVoteBlock(null, ev.id, id)).toMatch(/oylama kapalı/);
  });

  it("hakediş yazılmış oturum silinmez ve nedeni söylenir", async () => {
    const ev = await makeOpenEvent(), admin = await makeUser("hak@example.edu.tr", { admin: true }), ins = await makeUser("egitmen@example.edu.tr");
    await grant(admin.id, ins.id, ev.id, "instructor");
    const at = new Date("2026-05-01T10:00:00Z");
    const [s] = await db().insert(trainingSessions).values({ eventId: ev.id, title: "Oturum", startsAt: at, endsAt: new Date(at.getTime() + 3_600_000), plannedMinutes: 60 }).returning();
    await db().insert(payrollEntries).values({ eventId: ev.id, sessionId: s!.id, userId: ins.id, role: "instructor", plannedMinutes: 60, actualMinutes: 60, hourlyRate: "100.00", grossAmount: "100.00", status: "pending" });
    expect(await err(deleteTrainingSession(await actorOf(admin.id), ev.id, s!.id))).toMatchObject({ code: "conflict", message: expect.stringContaining("hakediş") });
  });
});
