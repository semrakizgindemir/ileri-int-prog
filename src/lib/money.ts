/** Lira tutarını Türkçe biçimde yazar: 1600 → "1.600,00 TL". */
export const formatTL = (lira: number | string) =>
  `${Number(lira).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
