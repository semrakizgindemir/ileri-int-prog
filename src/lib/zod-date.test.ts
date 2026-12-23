import { describe, expect, it } from "vitest";
import { localDate } from "./zod-date";

describe("localDate", () => {
  it("dilimsiz form değerini Türkiye saati sayar, dilimli değeri değiştirmez", () => {
    expect(localDate.parse("2027-03-02T10:00").toISOString()).toBe("2027-03-02T07:00:00.000Z");
    expect(localDate.parse("2027-03-02T10:00:00Z").toISOString()).toBe("2027-03-02T10:00:00.000Z");
    expect(localDate.safeParse("yarın").success).toBe(false);
  });
});
