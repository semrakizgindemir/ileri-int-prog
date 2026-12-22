import { describe, expect, it } from "vitest";
import { dailyCounts, gradeCounts } from "./stats";

describe("genel bakış sayımları", () => {
  it("günleri Türkiye saatine göre gruplar, boş günleri 0 sayar", () => {
    const r = dailyCounts([new Date("2027-03-01T22:30:00Z"), new Date("2027-03-02T10:00:00Z")], new Date("2027-03-03T12:00:00Z"), 3);
    expect(r.map((x) => [x.key, x.count])).toEqual([["2027-03-01", 0], ["2027-03-02", 2], ["2027-03-03", 0]]);
  });
  it("sınıfları sıralı sayar", () => {
    expect(gradeCounts([3, 0, 3, 1])).toEqual([{ label: "Hazırlık", count: 1 }, { label: "1. sınıf", count: 1 }, { label: "3. sınıf", count: 2 }]);
  });
});
