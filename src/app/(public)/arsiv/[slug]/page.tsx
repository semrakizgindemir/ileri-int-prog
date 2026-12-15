import type { Metadata } from "next";
import PageIntro from "@/components/landing/PageIntro";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getArchivedEventDetail } from "@/modules/archive/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Arşiv — BAUNTEK Game Jam" };

/** Kalıcı arşiv sayfası (PDF 18, kabul 20): etkinliğin sabitlenmiş kendi teması korunur, gizli/kişisel veri yer almaz. */
export default async function ArchivedEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getArchivedEventDetail(slug);
  if (!data) notFound();

  return (
    <div data-palette={data.theme.palette} data-font={data.theme.font} className="min-h-screen bg-bg text-fg">
      <PageIntro palette={data.theme.palette} />
      <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
        <Link href="/arsiv" className="text-sm font-medium underline underline-offset-4">← Tüm arşiv</Link>
        <header>
          <p className="font-mono text-xs uppercase tracking-widest text-muted">Arşiv · {data.event.year}</p>
          <h1 className="mt-1 font-pixel text-4xl font-bold">{data.theme.heroTitle || data.event.name}</h1>
          {data.event.tagline && <p className="mt-2 text-muted">{data.event.tagline}</p>}
        </header>

        <section className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="px-card p-4"><div className="text-xs font-mono text-muted">KATILIMCI</div><div className="text-2xl font-bold">{data.stats.participants}</div></div>
          <div className="px-card p-4"><div className="text-xs font-mono text-muted">TAKIM</div><div className="text-2xl font-bold">{data.stats.teams}</div></div>
          <div className="px-card p-4"><div className="text-xs font-mono text-muted">OYUN</div><div className="text-2xl font-bold">{data.stats.games}</div></div>
        </section>

        {data.event.description && (
          <section className="px-card p-6 text-sm whitespace-pre-line">{data.event.description}</section>
        )}

        {data.awards.length > 0 && (
          <section className="px-card p-6 text-sm space-y-2">
            <h2 className="text-xl font-bold">Ödüller</h2>
            <ul className="space-y-1">
              {data.awards.map((a) => (
                <li key={a.id}><strong>{a.name}:</strong> {a.winners.map((w) => w.gameTitle).join(", ") || "—"}</li>
              ))}
            </ul>
          </section>
        )}

        {data.games.length > 0 && (
          <section className="px-card p-6 text-sm space-y-2">
            <h2 className="text-xl font-bold">Yayınlanan oyunlar</h2>
            <ul className="space-y-1.5">
              {data.games.map((g) => (
                <li key={g.id} className="flex justify-between border-b border-[var(--border)] py-1">
                  <Link href={`/oyun/${g.slug}`} className="font-bold underline">{g.title}</Link>
                  <span className="text-muted">{g.teamName}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
