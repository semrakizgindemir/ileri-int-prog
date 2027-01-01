import { describe, expect, it } from "vitest";
import { can, hasRole, type Actor } from "./authorization";

const E1 = "event-1", E2 = "event-2";
const actor = (over: Partial<Actor> = {}): Actor => ({ userId: "u1", isSystemAdmin: false, memberships: [], ...over });

describe("can()", () => {
  it("oturumsuz kullanıcı hiçbir şey yapamaz", () => {
    expect(can(null, "event.panel.access", { eventId: E1 })).toBe(false);
  });

  it("rol yalnızca ait olduğu etkinlikte geçerlidir", () => {
    const a = actor({ memberships: [{ eventId: E1, role: "organizer" }] });
    expect(can(a, "member.manage", { eventId: E1 })).toBe(true);
    expect(can(a, "member.manage", { eventId: E2 })).toBe(false);
  });

  it("aynı kişi farklı etkinliklerde farklı rol taşıyabilir", () => {
    const a = actor({ memberships: [{ eventId: E1, role: "organizer" }, { eventId: E2, role: "participant" }] });
    expect(can(a, "member.manage", { eventId: E1 })).toBe(true);
    expect(can(a, "member.manage", { eventId: E2 })).toBe(false);
    expect(can(a, "event.panel.access", { eventId: E2 })).toBe(true);
  });

  it("başvuru sahibi iç panele giremez", () => {
    expect(can(actor({ memberships: [{ eventId: E1, role: "applicant" }] }), "event.panel.access", { eventId: E1 })).toBe(false);
  });

  it("etkinlik belirtilmeyen etkinlik-kapsamlı eylem reddedilir (fail-closed)", () => {
    expect(can(actor({ memberships: [{ eventId: E1, role: "organizer" }] }), "event.manage")).toBe(false);
  });

  it("profil yalnızca sahibince güncellenir", () => {
    expect(can(actor(), "profile.update", { ownerUserId: "u1" })).toBe(true);
    expect(can(actor(), "profile.update", { ownerUserId: "u2" })).toBe(false);
    expect(can(actor(), "profile.update", {})).toBe(false);
  });

  it("hesap yönetimi yalnızca sistem yöneticisinde; organizatörde bile değil", () => {
    expect(can(actor({ memberships: [{ eventId: E1, role: "organizer" }] }), "user.manage")).toBe(false);
    expect(can(actor({ isSystemAdmin: true }), "user.manage")).toBe(true);
  });

  it("etkinlik açma yalnızca sistem yöneticisinde; organizatör bile açamaz", () => {
    expect(can(actor({ memberships: [{ eventId: E1, role: "organizer" }] }), "event.create")).toBe(false);
    expect(can(actor({ isSystemAdmin: true }), "event.create")).toBe(true);
  });

  it("rol izolasyonu: jüri yalnızca kendi değerlendirme ve sertifika ekranına erişir", () => {
    const j = actor({ memberships: [{ eventId: E1, role: "jury" }] });
    expect(can(j, "event.panel.access", { eventId: E1 })).toBe(true);
    expect(can(j, "judging.score", { eventId: E1 })).toBe(true);
    expect(can(j, "certificate.access", { eventId: E1 })).toBe(true);
    for (const forbiddenAction of [
      "training.access", "attendance.access", "team.access", "jam.access", "submission.access",
      "media.access", "creative.submit", "payroll.view_own", "budget.manage", "announcement.manage",
      "application.review", "judging.manage",
    ] as const) {
      expect(can(j, forbiddenAction, { eventId: E1 }), forbiddenAction).toBe(false);
    }
  });

  it("rol izolasyonu: eğitmen takım, oyun teslimi, jüri, yaratıcı girdi ve bütçeye erişemez", () => {
    const inst = actor({ memberships: [{ eventId: E1, role: "instructor" }] });
    for (const allowed of ["training.access", "training.teach", "attendance.access", "attendance.manage", "payroll.view_own", "jam.access", "jam.support", "media.access", "certificate.access"] as const) {
      expect(can(inst, allowed, { eventId: E1 }), allowed).toBe(true);
    }
    for (const denied of ["team.access", "submission.access", "judging.score", "judging.manage", "creative.submit", "creative.manage", "budget.manage", "announcement.manage", "application.review", "payroll.manage"] as const) {
      expect(can(inst, denied, { eventId: E1 }), denied).toBe(false);
    }
  });

  it("rol izolasyonu: katılımcı jüri, hakediş, bütçe, duyuru ve başvuru yönetimine erişemez", () => {
    const p = actor({ memberships: [{ eventId: E1, role: "participant" }] });
    for (const allowed of ["training.access", "attendance.access", "attendance.checkin", "creative.submit", "team.access", "jam.access", "submission.access", "media.access", "certificate.access"] as const) {
      expect(can(p, allowed, { eventId: E1 }), allowed).toBe(true);
    }
    for (const denied of ["judging.score", "judging.manage", "payroll.view_own", "payroll.manage", "budget.manage", "announcement.manage", "application.review", "training.manage", "attendance.manage", "team.manage"] as const) {
      expect(can(p, denied, { eventId: E1 }), denied).toBe(false);
    }
  });
});

describe("hasRole()", () => {
  it("sistem yöneticisi her şeyi yapabilir ama katılımcı ya da jüri sayılmaz", () => {
    const admin = actor({ isSystemAdmin: true });
    expect(can(admin, "attendance.checkin", { eventId: E1 })).toBe(true);
    expect(hasRole(admin, E1, "participant")).toBe(false);
  });

  it("rolü yalnızca o etkinlikte sayar; oturumsuzda yoktur", () => {
    const a = actor({ memberships: [{ eventId: E1, role: "jury" }] });
    expect(hasRole(a, E1, "jury")).toBe(true);
    expect(hasRole(a, E2, "jury")).toBe(false);
    expect(hasRole(null, E1, "jury")).toBe(false);
  });
});
