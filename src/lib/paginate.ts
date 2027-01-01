export const PAGE_SIZE = 25;

/** `?sayfa=` değerini güvenli bir pozitif sayıya çevirir. */
export const pageNumber = (raw: string | undefined) => Math.min(100_000, Math.max(1, Number.parseInt(raw ?? "1", 10) || 1));

/** Bellekte hesaplanan (ör. puana göre sıralanan) listeyi sunucuda sayfalar; sayfa aşımında son sayfa döner. */
export function paginate<T>(items: readonly T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  return { rows: items.slice((current - 1) * size, current * size), page: current, pages };
}

/** Sayfa düğmeleri: ilk, son ve bulunulanın iki yanı; aradaki boşluk null. */
export function pageButtons(page: number, pages: number): (number | null)[] {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  // Tek sayfalık boşluğa nokta koymak yerine sayfanın kendisi yazılır.
  return shown.flatMap((n, i) => (i === 0 || n - shown[i - 1]! === 1 ? [n] : n - shown[i - 1]! === 2 ? [n - 1, n] : [null, n]));
}
