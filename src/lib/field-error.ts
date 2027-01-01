/** Form alanının denetim için gereken yanı; tarayıcıdaki `input`, `textarea` ve `select` buna uyar. */
export interface CheckedField {
  type: string;
  title?: string;
  min?: string;
  max?: string;
  step?: string;
  minLength?: number;
  validity: Partial<Record<Exclude<keyof ValidityState, "customError">, boolean>>;
}

/** Tarayıcının bulduğu hatanın Türkçe karşılığı. Tarayıcının kendi balonu dile ve cihaza göre değişir, bir iki saniyede de kaybolur. */
export function fieldError(f: CheckedField): string | null {
  const v = f.validity;
  if (v.valid) return null;
  const isDate = f.type.startsWith("date");
  if (v.badInput) return isDate ? "Tarihi eksiksiz yaz." : "Yalnız sayı yaz.";
  if (v.valueMissing) return f.type === "checkbox" ? "Devam etmek için bunu işaretle." : f.type.startsWith("select") ? "Listeden birini seç." : isDate ? "Bir tarih seç." : f.type === "file" ? "Bir dosya seç." : "Bu alanı doldur.";
  if (v.typeMismatch) return f.type === "email" ? "E-posta adresi eksik görünüyor. Örnek: ad.soyad@ornek.edu.tr" : "Adresi başındaki https:// ile yaz.";
  if (v.tooShort) return `En az ${f.minLength} karakter yaz.`;
  if (v.tooLong) return "Yazdığın çok uzun, biraz kısalt.";
  if (v.rangeUnderflow) return `En az ${f.min} olmalı.`;
  if (v.rangeOverflow) return `En çok ${f.max} olabilir.`;
  if (v.stepMismatch) return f.step === "0.01" ? "Virgülden sonra en çok iki basamak yaz." : f.step === "0.5" ? "Tam ya da buçuklu bir sayı yaz." : "Tam sayı yaz.";
  return f.title || "Yazdığını kontrol et.";
}
