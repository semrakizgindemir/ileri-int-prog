import Link from "next/link";

const TABS = [
  ["genel", "", "Genel"], ["tema", "/tema", "Tema"], ["asamalar", "/asamalar", "Aşamalar"], ["vitrin", "/vitrin", "Vitrin"],
] as const;

/** Etkinlik ayar sayfaları arası gezinme (sunucu bileşeni; mevcut sekme aria-current ile işaretlenir). */
export default function SettingsNav({ slug, active }: { slug: string; active: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Etkinlik ayarları" className="mb-8 flex flex-wrap gap-2">
      {TABS.map(([key, path, label]) => (
        <Link key={key} href={`/panel/etkinlik/${slug}/ayarlar${path}`} aria-current={key === active ? "page" : undefined}
          className={`px-btn px-4 py-2 text-sm ${key === active ? "bg-accent text-on-accent" : "bg-surface"}`}>{label}</Link>
      ))}
    </nav>
  );
}
