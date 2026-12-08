import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";
import { getEventResults, getMyPublicVote } from "@/modules/judging/service";
import { PublicVoteButton } from "@/modules/judging/ui/JudgingForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sonuçlar — BAUNTEK Game Jam" };

export default async function PublicResultsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event || event.status === "draft") notFound();
  const session = await getCurrentUser();
  const [results, myVote] = await Promise.all([
    getEventResults(session?.actor ?? null, event.id).catch(() => null),
    getMyPublicVote(session?.actor ?? null, event.id),
  ]);
  if (!results) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">{event.name} — Sonuçlar</h1>

      <section className="px-card p-6 text-sm">
        <h2 className="mb-3 text-xl font-bold">Sıralama</h2>
        <ol className="space-y-3">
          {results.ranking.map((r) => (
            <li key={r.gameId} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div>
                <strong>#{r.rank} {r.title}</strong> ({r.teamName})
                <div className="font-mono text-xs text-muted">{r.weightedScore.toFixed(2)} puan · {r.publicVotes} halk oyu</div>
              </div>
              {session && (
                <PublicVoteButton eventId={event.id} gameId={r.gameId} votedGameId={myVote?.gameId ?? null} />
              )}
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
