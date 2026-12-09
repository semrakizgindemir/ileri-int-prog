import { describe, expect, it } from "vitest";
import { signGamePreviewToken, verifyGamePreviewToken } from "./preview-token";

describe("game preview token (HMAC-SHA256)", () => {
  const versionId = "11111111-2222-4333-8444-555555555555";
  const otherVersionId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

  it("imzalı jeton geçerli sürüm ve süre içinde doğrulanır, yanlış sürüm/değiştirilmiş imza/süre dolumunda reddedilir", () => {
    const t0 = new Date("2026-05-10T10:00:00Z");
    const clockStart = { now: () => t0 };
    const token = signGamePreviewToken(versionId, 600, clockStart);

    // Süre içinde ve doğru sürümle geçerli
    expect(verifyGamePreviewToken(token, versionId, { now: () => new Date("2026-05-10T10:05:00Z") })).toBe(true);
    // Farklı sürüm ID ile reddedilir
    expect(verifyGamePreviewToken(token, otherVersionId, clockStart)).toBe(false);
    // İmzası bozulmuş jeton reddedilir
    const tampered = `${token.slice(0, -2)}XX`;
    expect(verifyGamePreviewToken(tampered, versionId, clockStart)).toBe(false);
    // Süre dolunca reddedilir
    expect(verifyGamePreviewToken(token, versionId, { now: () => new Date("2026-05-10T10:10:01Z") })).toBe(false);
    // Bozuk biçim reddedilir
    expect(verifyGamePreviewToken("gecersiz-jeton", versionId, clockStart)).toBe(false);
  });
});
