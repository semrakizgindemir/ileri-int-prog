import { describe, expect, it } from "vitest";
import { fieldError } from "./field-error";

describe("form alanı hatası", () => {
  it("geçerli alanda ileti yoktur", () => expect(fieldError({ type: "text", validity: { valid: true } })).toBeNull());
  it("boş bırakılan alanın türüne göre ne yapılacağını söyler", () => {
    const empty = (type: string) => fieldError({ type, validity: { valueMissing: true } });
    expect(["text", "datetime-local", "select-one", "checkbox", "file"].map(empty)).toEqual(["Bu alanı doldur.", "Bir tarih seç.", "Listeden birini seç.", "Devam etmek için bunu işaretle.", "Bir dosya seç."]);
  });
  it("sınırı okunur yazar", () => {
    expect(fieldError({ type: "number", min: "0", validity: { rangeUnderflow: true } })).toBe("En az 0 olmalı.");
    expect(fieldError({ type: "number", max: "100", validity: { rangeOverflow: true } })).toBe("En çok 100 olabilir.");
    expect(fieldError({ type: "password", minLength: 10, validity: { tooShort: true } })).toBe("En az 10 karakter yaz.");
  });
  it("yarım tarih, boş tarihten ayrı söylenir", () => expect(fieldError({ type: "datetime-local", validity: { badInput: true, valueMissing: true } })).toBe("Tarihi eksiksiz yaz."));
  it("ondalık adımı ve kalıp açıklamasını söyler", () => {
    expect(fieldError({ type: "number", step: "0.01", validity: { stepMismatch: true } })).toBe("Virgülden sonra en çok iki basamak yaz.");
    expect(fieldError({ type: "text", title: "Yalnız rakam yaz.", validity: { patternMismatch: true } })).toBe("Yalnız rakam yaz.");
  });
});
