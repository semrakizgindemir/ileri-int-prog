import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";
import { APPLICATION_TRANSITIONS, OFFER_TRANSITIONS, PAYROLL_TRANSITIONS } from "./state-machine";

describe("csv yardımcısı", () => {
  it("formül enjeksiyonunu engeller, BOM ve ; ayırıcı kullanır", () => {
    expect(csvCell("=CMD|' /C calc'!A0")).toBe("\"'=CMD|' /C calc'!A0\"");
    expect(csvCell("+1+1")).toBe("\"'+1+1\"");
    expect(csvCell("-2")).toBe("\"'-2\"");
    expect(csvCell("@SUM(A1)")).toBe("\"'@SUM(A1)\"");
    expect(csvCell("\tfoo")).toBe("\"'\tfoo\"");
    expect(csvCell('Ali "Veli"')).toBe('"Ali ""Veli"""');

    const out = toCsv([{ name: "=EVIL", score: 90 }], [
      { header: "Ad", value: (r) => r.name },
      { header: "Puan", value: (r) => r.score },
    ]);
    expect(out.startsWith("\uFEFF")).toBe(true);
    expect(out).toBe('\uFEFF"Ad";"Puan"\r\n"\'=EVIL";"90"');
  });
});

describe("durum makineleri", () => {
  it("izinli geçişlere izin verir, izinsizleri conflict ile reddeder", () => {
    expect(() => APPLICATION_TRANSITIONS.assertTransition("submitted", "accepted")).not.toThrow();
    expect(() => APPLICATION_TRANSITIONS.assertTransition("rejected", "accepted")).toThrow();
    expect(() => OFFER_TRANSITIONS.assertTransition("pending", "confirmed")).not.toThrow();
    expect(() => OFFER_TRANSITIONS.assertTransition("expired", "confirmed")).toThrow();
    expect(() => PAYROLL_TRANSITIONS.assertTransition("approved", "paid")).not.toThrow();
    expect(() => PAYROLL_TRANSITIONS.assertTransition("paid", "pending")).toThrow();
  });
});
