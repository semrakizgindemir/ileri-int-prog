// Türkiye sabit UTC+3 (2016'dan beri yaz saati yok). Form girdisi bu dilimde yorumlanır; gösterim Europe/Istanbul.
export const APP_TZ = "Europe/Istanbul";

/** "2027-03-20T10:00" (datetime-local) → Date; boş → null; geçersiz → undefined. */
export function parseLocalTR(v: string | null | undefined): Date | null | undefined {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return undefined;
  const d = new Date(`${s}:00+03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Date → datetime-local değeri (İstanbul saati). */
export function toLocalInput(d: Date | null | undefined): string {
  if (!d) return "";
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: APP_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return p.replace(" ", "T");
}

export const formatDateTR = (d: Date, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone: APP_TZ, ...opts }).format(d);

const relative = new Intl.RelativeTimeFormat("tr-TR", { numeric: "auto" });
/** "12 dakika önce", "dün", "3 gün sonra". */
export function relativeTR(d: Date, now: Date): string {
  const min = Math.round((d.getTime() - now.getTime()) / 60_000), abs = Math.abs(min);
  if (abs < 60) return relative.format(min, "minute");
  if (abs < 1440) return relative.format(Math.round(min / 60), "hour");
  return relative.format(Math.round(min / 1440), "day");
}
