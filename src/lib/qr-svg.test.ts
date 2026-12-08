import { describe, expect, it } from "vitest";
import { computeFormatBits, computeVersionBits, encodeQrMatrix, qrToSvgParts } from "./qr-svg";

describe("saf TypeScript QR kod üreticisi (ISO/IEC 18004)", () => {
  it("ISO format ve sürüm BCH vektörlerini doğru hesaplar", () => {
    expect(computeFormatBits(0)).toBe(0x77c4); // ECC-L, maske 0
    expect(computeVersionBits(7)).toBe(0x07c94); // Sürüm 7 standart vektörü
  });

  it("kısa ve uzun URL'ler için geçerli bulucu desenli matris ve SVG üretir", () => {
    const shortM = encodeQrMatrix("https://baun.edu.tr/sertifika/demoValidCertCode20260001");
    expect(shortM.length).toBeGreaterThanOrEqual(29);
    // Sol üst bulucu deseni (7x7 çerçeve + 3x3 merkez)
    expect(shortM[0]![0]).toBe(true);
    expect(shortM[1]![1]).toBe(false);
    expect(shortM[3]![3]).toBe(true);
    // Sabit koyu modül
    expect(shortM[shortM.length - 8]![8]).toBe(true);

    const longUrl = `http://localhost:3000/panel/etkinlik/game-jam-kamp-2026/yoklama?qr=${"A".repeat(160)}`;
    const svg = qrToSvgParts(longUrl);
    expect(svg.viewBoxSize).toBeGreaterThanOrEqual(53);
    expect(svg.path.startsWith("M")).toBe(true);
  });
});
