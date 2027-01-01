import type { Metadata } from "next";
import Link from "next/link";
import History from "@/components/landing/History";
import FilterForm from "@/components/ui/FilterForm";
import { listArchivedEvents } from "@/modules/archive/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Arşiv — BAUNTEK Game Jam" };

export default async function ArchiveListPage({ searchParams }: { searchParams: Promise<{ q?: string; year?: string }> }) {
  const sp = await searchParams;
  const year = sp.year ? Number(sp.year) : undefined;
  const events = await listArchivedEvents({ year: year && Number.isInteger(year) ? year : undefined, q: sp.q });
  const searching = !!(sp.q || sp.year);

  return (
    <main className="page">
      <h1>Arşiv</h1>
      <p className="home-lead">Biten etkinlikler burada kalır. Oyunları hâlâ oynayabilirsin.</p>

      <section aria-labelledby="h-site">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2 id="h-site">Sitede oynanabilenler</h2>
          <FilterForm className="flex flex-wrap gap-3">
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Etkinlik adı" aria-label="Etkinlik adı" className="input w-56! min-h-13!" />
            <input name="year" type="number" defaultValue={sp.year ?? ""} placeholder="Yıl" aria-label="Yıl" className="input w-28! min-h-13!" />
            <button type="submit" className="pb">Ara</button>
          </FilterForm>
        </div>
        {events.length === 0 ? (
          <p className="home-lead">{searching ? <>Bu aramaya uyan etkinlik yok. <Link href="/arsiv" className="underline underline-offset-4">Aramayı temizle</Link></> : "Henüz arşivlenen etkinlik yok."}</p>
        ) : (
          <ul className="home-list">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/arsiv/${e.slug}`}>
                  <span className="home-year">{e.year}</span>
                  <span className="min-w-0 flex-1"><b>{e.name}</b>{e.tagline && <small>{e.tagline}</small>}</span>
                  <span className="home-go">Arşive bak</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!searching && <section aria-labelledby="h-onceki"><h2 id="h-onceki">Önceki Game Jam&apos;ler</h2><History /></section>}
    </main>
  );
}
