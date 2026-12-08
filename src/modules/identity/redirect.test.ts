import { describe, expect, it } from "vitest";
import { safeNext } from "./redirect";

describe("safeNext (open redirect)", () => {
  it("site içi yolları kabul eder", () => {
    expect(safeNext("/panel/etkinlik/x")).toBe("/panel/etkinlik/x");
  });
  it.each(["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "panel", "", undefined, 42])(
    "%j → /panel", (v) => expect(safeNext(v)).toBe("/panel"),
  );
});
