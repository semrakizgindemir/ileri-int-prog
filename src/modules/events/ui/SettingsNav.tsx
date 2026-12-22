import Link from "next/link";

const TABS = [
  ["genel", "", "Genel"], ["kurallar", "/kurallar", "Kontenjan ve kurallar"], ["tema", "/tema", "Tema"], ["asamalar", "/asamalar", "Aşamalar"], ["vitrin", "/vitrin", "Vitrin"],
] as const;

/** Etkinlik ayar sayfaları arası sekmeler (sunucu bileşeni; mevcut sekme aria-current ile işaretlenir). */
export default function SettingsNav({ slug, active }: { slug: string; active: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Etkinlik ayarları" className="tabs">
      {TABS.map(([key, path, label]) => (
        <Link key={key} href={`/panel/etkinlik/${slug}/ayarlar${path}`} aria-current={key === active ? "page" : undefined} className="tab">{label}</Link>
      ))}
    </nav>
  );
}
