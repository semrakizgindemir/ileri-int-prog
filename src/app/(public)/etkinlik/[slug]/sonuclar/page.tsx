import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";
import { getEventResults, getMyPublicVote, getVoteBlock } from "@/modules/judging/service";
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
  const voted = results.ranking.some((r) => r.publicVotes > 0);
  const blocked = new Map(session ? await Promise.all(results.ranking.map(async (r) => [r.gameId, await getVoteBlock(session.actor, event.id, r.gameId)] as const)) : []);

  return (
    <main className="page">
      <Link href={`/${event.status === "archived" ? "arsiv" : "etkinlik"}/${event.slug}`} className="font-medium underline underline-offset-4">{event.name} sayfası</Link>
      <h1 className="mt-6">{event.name}: sonuçlar</h1>

      <section>
        <h2>Sıralama</h2>
        <ol className="mt-5">
          {results.ranking.map((r) => (
            <li key={r.gameId} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line py-4">
              <span className="w-14 font-pixel text-5xl leading-none text-accent">{r.rank}</span>
              <div className="min-w-0 flex-1">
                <strong className="text-xl">{r.title}</strong>
                <div className="text-muted">{r.teamName}, {r.weightedScore.toFixed(2)} puan{voted && `, ${r.publicVotes} halk oyu`}</div>
              </div>
              {session && (myVote || !blocked.get(r.gameId)) && (
                <PublicVoteButton eventId={event.id} gameId={r.gameId} votedGameId={myVote?.gameId ?? null} />
              )}
            </li>
          ))}
        </ol>
      </section>

      {results.awards.length > 0 && (
        <section>
          <h2>Ödüller</h2>
          <ul className="mt-4 space-y-2 text-lg">
            {results.awards.map((a) => (
              <li key={a.id}>
                <strong>{a.name}:</strong> {a.winners.map((w) => w.gameTitle).join(", ") || "Kazanan girilmedi"}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
