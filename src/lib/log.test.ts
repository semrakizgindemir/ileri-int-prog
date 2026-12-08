import { describe, expect, it } from "vitest";
import { extractSafeErrorMeta, formatLogLine, sanitizeLogMeta } from "./log";

describe("PII-safe structured logger (Faz 9.1)", () => {
  it("yalnızca beyaz listedeki alanları korur; e-posta, parola, jeton, öğrenci no ve bilinmeyen alanları eler", () => {
    const line = formatLogLine("error", "action.failed", {
      action: "auth.login",
      status: 500,
      eventId: "11111111-2222-4333-8444-555555555555",
      email: "ogrenci@baun.edu.tr",
      password: "Super-Secret-Password!",
      studentNo: "202412345",
      token: "abcdef0123456789abcdef0123456789abcdef",
      phone: "05551234567",
      fullName: "Ayşe Yılmaz",
    });

    expect(line).toContain('"action":"auth.login"');
    expect(line).toContain('"status":500');
    expect(line).not.toContain("ogrenci@baun.edu.tr");
    expect(line).not.toContain("Super-Secret-Password");
    expect(line).not.toContain("202412345");
    expect(line).not.toContain("abcdef0123456789");
    expect(line).not.toContain("05551234567");
    expect(line).not.toContain("Ayşe Yılmaz");
  });

  it("beyaz listedeki alan içine sızan e-posta veya uzun jeton dizelerini maskeler", () => {
    const clean = sanitizeLogMeta({
      action: "fail for user@baun.edu.tr token=0123456789abcdef0123456789abcdef0123",
    });
    expect(clean.action).not.toContain("user@baun.edu.tr");
    expect(clean.action).not.toContain("0123456789abcdef");
    expect(clean.action).toContain("[redacted-email]");
    expect(clean.action).toContain("[redacted]");
  });

  it("hata nesnesinden mesaj/yığın sızdırmadan yalnızca ad ve kod çıkarır", () => {
    const err = Object.assign(new Error("duplicate key email=gizli@baun.edu.tr"), { code: "23505" });
    const meta = extractSafeErrorMeta(err);
    expect(meta).toEqual({ errName: "Error", errCode: "23505" });
    expect(JSON.stringify(meta)).not.toContain("gizli@baun.edu.tr");
  });
});
