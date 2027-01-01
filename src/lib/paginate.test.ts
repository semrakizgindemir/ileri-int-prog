import { describe, expect, it } from "vitest";
import { pageButtons, pageNumber, paginate } from "./paginate";

describe("sayfalama", () => {
  it("geçersiz değeri ilk sayfaya, aşan sayfayı son sayfaya çeker", () => {
    expect([pageNumber(undefined), pageNumber("-3"), pageNumber("abc"), pageNumber("4")]).toEqual([1, 1, 1, 4]);
    const list = Array.from({ length: 53 }, (_, i) => i);
    expect(paginate(list, 2).rows[0]).toBe(25);
    expect(paginate(list, 99)).toMatchObject({ page: 3, pages: 3, rows: [50, 51, 52] });
    expect(paginate([], 1)).toMatchObject({ page: 1, pages: 1, rows: [] });
  });
});

describe("sayfa düğmeleri", () => {
  it("ilk, son ve bulunulanın iki yanını gösterir; tek sayfalık boşluğu doldurur", () => {
    expect(pageButtons(1, 1)).toEqual([1]);
    expect(pageButtons(4, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageButtons(10, 20)).toEqual([1, null, 9, 10, 11, null, 20]);
  });
});
