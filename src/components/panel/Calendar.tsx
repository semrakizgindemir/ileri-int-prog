export type CalendarItem = { id: string; title: string; day: string; time: string }; // day: YYYY-MM-DD (TR saati)

const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const monthLabel = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
const pad = (n: number) => String(n).padStart(2, "0");

/** Oturumların düştüğü ayların takvim görünümü; hücredeki bağlantı ilgili oturum kartına götürür. */
export default function Calendar({ items }: { items: CalendarItem[] }) {
  const months = [...new Set(items.map((i) => i.day.slice(0, 7)))].sort();
  return (
    <div className="space-y-6">
      {months.map((month) => {
        const [y, m] = month.split("-").map(Number) as [number, number];
        const first = new Date(Date.UTC(y, m - 1, 1));
        const lead = (first.getUTCDay() + 6) % 7; // hafta pazartesi başlar
        const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
        return (
          <div key={month}>
            <h3 className="label-text capitalize">{monthLabel.format(first)}</h3>
            <div className="grid grid-cols-7 gap-px overflow-hidden border border-line bg-line text-[0.9375rem]">
              {WEEKDAYS.map((d) => <div key={d} aria-hidden className="bg-surface-2 p-2 text-center font-medium">{d}</div>)}
              {Array.from({ length: lead }, (_, i) => <div key={`bos-${i}`} className="bg-surface" />)}
              {Array.from({ length: days }, (_, i) => {
                const day = `${month}-${pad(i + 1)}`;
                const today = items.filter((it) => it.day === day);
                return (
                  <div key={day} className="min-h-16 min-w-0 bg-surface p-2">
                    <span className={today.length ? "font-semibold" : "text-muted"}>{i + 1}</span>
                    {today.map((it) => (
                      <a key={it.id} href={`#oturum-${it.id}`} className="link -mx-2 mt-1 flex min-h-11 items-center px-1 sm:px-2" title={`${it.time} ${it.title}`}>{it.time}<span className="ml-1 truncate max-sm:sr-only">{it.title}</span></a>
                    ))}
                  </div>
                );
              })}
              {Array.from({ length: (7 - ((lead + days) % 7)) % 7 }, (_, i) => <div key={`son-${i}`} className="bg-surface" />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
