/**
 * Türkçe Excel uyumlu, CSV enjeksiyonu korumalı dışa aktarma yardımcısı (00-GENEL §4.5).
 * UTF-8 BOM + `;` ayırıcı + `= + - @ \t \r` ile başlayan hücrelere tek tırnak öneki.
 */
export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv<T>(rows: readonly T[], columns: ReadonlyArray<{ header: string; value: (row: T) => unknown }>): string {
  const head = columns.map((c) => csvCell(c.header)).join(";");
  const body = rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(";"));
  return `\uFEFF${[head, ...body].join("\r\n")}`;
}
