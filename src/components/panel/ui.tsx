import { ArrowLeft, Inbox } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/* Panel sayfalarının ortak yapı taşları. Hepsi sunucu bileşenidir; veri çekmez, yalnızca düzen verir. */

export type Tone = "neutral" | "ok" | "warn" | "danger" | "info";

export function PageHeader({ title, description, back, badge, actions }: {
  title: ReactNode; description?: ReactNode; back?: { href: string; label: string }; badge?: ReactNode; actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-[min(100%,18rem)] flex-1">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1.5 text-[0.8125rem] text-muted hover:text-fg">
            <ArrowLeft aria-hidden className="size-3.5" />{back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-title">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Kart bölümü. `flush` tablo gibi kenara dayanan içerik içindir. */
export function Card({ title, description, actions, children, flush = false, id }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode; flush?: boolean; id?: string;
}) {
  return (
    <section className="card min-w-0" aria-labelledby={id}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 id={id} className="card-title">{title}</h2>}
            {description && <p className="hint">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, sub, href, tone }: { label: string; value: ReactNode; sub?: ReactNode; href?: string; tone?: "danger" | "warn" }) {
  const body = (
    <>
      <div className="text-[0.8125rem] text-muted">{label}</div>
      <div className={`mt-1 break-words font-mono text-2xl font-bold ${tone === "danger" ? "text-danger" : tone === "warn" ? "text-accent" : ""}`}>{value}</div>
      {sub && <div className="mt-1 hint">{sub}</div>}
    </>
  );
  return href
    ? <Link href={href} className="card block px-4 py-3.5 transition-colors hover:border-[var(--line-strong)]">{body}</Link>
    : <div className="card px-4 py-3.5">{body}</div>;
}

export function Badge({ tone = "neutral", plain = false, children }: { tone?: Tone; plain?: boolean; children: ReactNode }) {
  return <span className={`badge ${tone === "neutral" ? "" : `badge-${tone}`} ${plain ? "plain" : ""}`}>{children}</span>;
}

export function Empty({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-5 py-10 text-center">
      <span className="mb-3 grid size-10 place-items-center bg-surface-2 text-muted [&_svg]:size-5">{icon ?? <Inbox aria-hidden />}</span>
      <p className="font-medium">{title}</p>
      {children && <p className="mt-1 max-w-md text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Dar ekranda yana kayan tablo. `relative`: sr-only öğeler taşma kutusunun dışına kaçmasın. */
export function Table({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-[inherit]">
      <table className="tbl">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

/** Sayfa içi sekmeler. Seçim adreste durur (?sekme=): yenilenince kaybolmaz, bağlantı paylaşılabilir. */
export function Tabs<K extends string>({ label, base, active, items }: {
  label: string; base: string; active: K; items: ReadonlyArray<{ key: K; label: string; count?: number }>;
}) {
  return (
    <nav aria-label={label} className="tabs">
      {items.map((t, i) => (
        <Link key={t.key} href={i === 0 ? base : `${base}?sekme=${t.key}`} scroll={false} aria-current={t.key === active ? "page" : undefined} className="tab">
          {t.label}
          {t.count !== undefined && <span className="badge plain">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
export const pickTab = <K extends string>(value: string | undefined, keys: readonly [K, ...K[]]): K =>
  keys.find((k) => k === value) ?? keys[0];

/** Etiket–değer listesi. */
export function Facts({ items, cols = 2 }: { items: ReadonlyArray<readonly [string, ReactNode]>; cols?: 1 | 2 | 3 }) {
  return (
    <dl className={`grid gap-x-6 gap-y-3.5 ${cols === 3 ? "sm:grid-cols-3" : cols === 2 ? "sm:grid-cols-2" : ""}`}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="hint">{k}</dt>
          <dd className="mt-0.5 break-words font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Tek serili yatay çubuk: değer her zaman metin olarak yazar, çubuk yalnızca büyüklüğü gösterir. */
export function BarRow({ label, value, max, suffix }: { label: string; value: number; max: number; suffix?: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,11rem)_1fr_4.5rem] items-center gap-3" title={`${label}: ${value}${suffix ? ` (${suffix})` : ""}`}>
      <span className="truncate text-muted">{label}</span>
      <span aria-hidden><span className="seg-bar" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, minWidth: value > 0 ? 5 : 0 }} /></span>
      <span className="text-right font-medium tabular-nums">{value}{suffix && <span className="ml-1.5 hint font-normal">{suffix}</span>}</span>
    </div>
  );
}

export const dateTime = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } as const;
export const dateTimeLong = { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" } as const;

/** Sunucu taraflı sayfalama bağlantıları. `href` sayfa numarasından adres üretir. */
export function Pager({ page, hasNext, href, info }: { page: number; hasNext: boolean; href: (n: number) => string; info?: string }) {
  if (page === 1 && !hasNext) return null;
  return (
    <nav aria-label="Sayfalar" className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
      {page > 1 ? <Link href={href(page - 1)} className="btn btn-sm">Önceki</Link> : <span />}
      <span className="hint">{info ?? `Sayfa ${page}`}</span>
      {hasNext ? <Link href={href(page + 1)} className="btn btn-sm">Sonraki</Link> : <span />}
    </nav>
  );
}
