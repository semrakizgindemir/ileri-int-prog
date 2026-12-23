import { describe, expect, it } from "vitest";
import { pageNumber, paginate } from "./paginate";

describe("sayfalama", () => {
  it("geçersiz değeri ilk sayfaya, aşan sayfayı son sayfaya çeker", () => {
    expect([pageNumber(undefined), pageNumber("-3"), pageNumber("abc"), pageNumber("4")]).toEqual([1, 1, 1, 4]);
    const list = Array.from({ length: 53 }, (_, i) => i);
    expect(paginate(list, 2).rows[0]).toBe(25);
    expect(paginate(list, 99)).toMatchObject({ page: 3, pages: 3, rows: [50, 51, 52] });
    expect(paginate([], 1)).toMatchObject({ page: 1, pages: 1, rows: [] });
  });
});
