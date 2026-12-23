export const PAGE_SIZE = 25;

/** `?sayfa=` değerini güvenli bir pozitif sayıya çevirir. */
export const pageNumber = (raw: string | undefined) => Math.min(100_000, Math.max(1, Number.parseInt(raw ?? "1", 10) || 1));

/** Bellekte hesaplanan (ör. puana göre sıralanan) listeyi sunucuda sayfalar; sayfa aşımında son sayfa döner. */
export function paginate<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  return { rows: items.slice((current - 1) * size, current * size), page: current, pages };
}
