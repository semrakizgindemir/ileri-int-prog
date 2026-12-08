import { describe, expect, it } from "vitest";
import { isAllowedStudentEmail } from "./validation";

describe("isAllowedStudentEmail", () => {
  const d = "baun.edu.tr";
  it("izinli alan adı ve alt alan adlarını kabul eder", () => {
    expect(isAllowedStudentEmail("ali@baun.edu.tr", d)).toBe(true);
    expect(isAllowedStudentEmail("ali@ogr.baun.edu.tr", d)).toBe(true);
    expect(isAllowedStudentEmail("ALI@BAUN.EDU.TR", d)).toBe(true);
  });
  it("benzer/sahte alan adlarını reddeder", () => {
    for (const e of ["ali@baun.edu.tr.evil.com", "ali@evilbaun.edu.tr", "ali@baun.edu.tr@evil.com", "ali@gmail.com", "baun.edu.tr", "@baun.edu.tr", "ali@"]) {
      expect(isAllowedStudentEmail(e, d), e).toBe(false);
    }
  });
  it("virgülle ayrılmış birden çok alan adı", () => {
    expect(isAllowedStudentEmail("a@demo.example", "baun.edu.tr, demo.example")).toBe(true);
    expect(isAllowedStudentEmail("a@x.com", "baun.edu.tr, demo.example")).toBe(false);
    expect(isAllowedStudentEmail("a@baun.edu.tr", "")).toBe(false); // boş yapılandırma = hepsi reddedilir
  });
});
