import { describe, expect, it } from "vitest";
import { renderPdf, wrap } from "./pdf";

describe("PDF yazıcısı", () => {
  it("Türkçe harfleri Windows-1254 kodlarıyla yazar, parantezleri kaçışlar", () => {
    const out = renderPdf([{ text: "Ağ (İş)" }]).toString("latin1");
    expect(out).toContain("(A\u00f0 \\(\u00dd\u00fe\\))");
    expect(out.startsWith("%PDF-1.4")).toBe(true);
  });

  it("uzun metni satırlara böler ve sayfa dolunca yeni sayfa açar", () => {
    expect(wrap("kelime ".repeat(100), 12).length).toBeGreaterThan(5);
    const out = renderPdf(Array.from({ length: 60 }, (_, i) => ({ text: `satır ${i}` }))).toString("latin1");
    expect(out).toContain("/Count 3");
  });
});
