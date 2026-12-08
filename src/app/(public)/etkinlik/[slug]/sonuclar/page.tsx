import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";
import { getEventResults } from "@/modules/judging/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sonuçlar — BAUNTEK Game Jam" };

export default async function PublicResultsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event || event.status === "draft") notFound();
  const session = await getCurrentUser();
  const results = await getEventResults(session?.actor ?? null, event.id).catch(() => null);
  if (!results) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">{event.name} — Sonuçlar</h1>

      <section className="px-card p-6 text-sm">
        <h2 className="mb-3 text-xl font-bold">Sıralama</h2>
        <ol className="space-y-2">
          {results.ranking.map((r) => (
            <li key={r.gameId} className="flex justify-between border-b border-[var(--border)] py-2">
              <span><strong>#{r.rank} {r.title}</strong> ({r.teamName})</span>
              <span className="font-mono">{r.weightedScore.toFixed(2)} puan · {r.publicVotes} halk oyu</span>
            </li>
          ))}
        </ol>
      </section>

      {results.awards.length > 0 && (
        <section className="px-card p-6 text-sm">
          <h2 className="mb-3 text-xl font-bold">Ödüller</h2>
          <ul className="space-y-2">
            {results.awards.map((a) => (
              <li key={a.id}>
                <strong>{a.name}:</strong> {a.winners.map((w) => w.gameTitle).join(", ") || "—"}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
