import { describe, expect, it } from "vitest";
import { can, type Actor } from "./authorization";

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
});
