import { describe, expect, it } from "vitest";
import { PHASES } from "@/modules/events/progress";
import { elapsed } from "./util";
import { SUMMER, WEATHERS, spread } from "./scene";

describe("sahne yardımcıları", () => {
  it("her süreç aşamasının kendi havası vardır", () => { expect(WEATHERS).toHaveLength(PHASES.length); expect(SUMMER).toHaveLength(PHASES.length); });
  it("öğeleri eşit aralıkla dağıtır", () => {
    expect(spread(0, 0.1, 0.9)).toEqual([]);
    expect(spread(1, 0.1, 0.9)).toEqual([0.5]);
    const xs = spread(3, 0.1, 0.9);
    expect(xs[0]).toBeCloseTo(0.1); expect(xs[1]).toBeCloseTo(0.5); expect(xs[2]).toBeCloseTo(0.9);
  });
  it("kare damgası geriden gelirse süre eksiye düşmez (açılış ekranda takılı kalıyordu)", () => {
    expect(elapsed(100, 108)).toBe(0);
    expect(elapsed(116, 100)).toBeCloseTo(0.016);
  });
});
