import type { Metadata } from "next";
import PageIntro from "@/components/landing/PageIntro";
import Link from "next/link";
import { listArchivedEvents } from "@/modules/archive/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Etkinlik arşivi — BAUNTEK Game Jam" };

export default async function ArchiveListPage({ searchParams }: { searchParams: Promise<{ q?: string; year?: string }> }) {
  const sp = await searchParams;
  const year = sp.year ? Number(sp.year) : undefined;
  const events = await listArchivedEvents({ year: year && Number.isInteger(year) ? year : undefined, q: sp.q });

  return (
    <>
    <PageIntro />
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href="/" className="text-sm font-medium underline underline-offset-4">← Ana sayfa</Link>
      <h1 className="font-pixel text-3xl font-bold">Etkinlik arşivi ({events.length})</h1>

      <form method="get" className="flex flex-wrap gap-3">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Etkinlik ara…" className="border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm" />
        <input name="year" type="number" defaultValue={sp.year ?? ""} placeholder="Yıl" className="w-28 border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm" />
        <button type="submit" className="px-btn bg-surface px-4 py-1.5 text-sm">Filtrele</button>
      </form>

      {events.length === 0 ? (
        <p className="px-card p-6 text-muted">Arşivlenmiş etkinlik bulunamadı.</p>
      ) : (
        <ul className="space-y-3">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/arsiv/${e.slug}`} className="px-card px-card-hover flex items-center justify-between p-4">
                <div>
                  <div className="font-bold">{e.name}</div>
                  {e.tagline && <div className="text-sm text-muted">{e.tagline}</div>}
                </div>
                <span className="font-mono text-sm font-bold">{e.year}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
    </>
  );
}
