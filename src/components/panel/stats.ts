/** Genel bakış grafiklerinin sayımları. Veriyi sayfa verir; burada yalnızca gruplama var. */
const DAY = 864e5;
const dayKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(d);
const dayLabel = (d: Date) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long" }).format(d);

/** Bugün dahil son `days` günün her biri için kayıt sayısı (Türkiye saatiyle). */
export function dailyCounts(dates: readonly Date[], now: Date, days: number) {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(dayKey(d), (counts.get(dayKey(d)) ?? 0) + 1);
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getTime() - (days - 1 - i) * DAY);
    return { key: dayKey(d), label: dayLabel(d), count: counts.get(dayKey(d)) ?? 0 };
  });
}

/** Sınıfa göre sayım; 0 hazırlık. Kayıt olmayan sınıflar listelenmez. */
export function gradeCounts(grades: readonly number[]) {
  return [...new Set(grades)].sort((a, b) => a - b).map((g) => ({ label: g === 0 ? "Hazırlık" : `${g}. sınıf`, count: grades.filter((x) => x === g).length }));
}
