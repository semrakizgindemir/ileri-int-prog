import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getEventResults, listMyJuryAssignments } from "@/modules/judging/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Jüri değerlendirmesi — BAUNTEK Game Jam" };

export default async function EventJuryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const isManager = can(actor, "judging.manage", { eventId: event.id });
  const isJuror = can(actor, "judging.score", { eventId: event.id });
  if (!isManager && !isJuror) notFound();

  const [assignments, results] = await Promise.all([
    isJuror ? listMyJuryAssignments(actor, event.id) : Promise.resolve([]),
    isManager ? getEventResults(actor, event.id) : Promise.resolve(null),
  ]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Jüri değerlendirmesi ve sonuçlar</h1>

      {isJuror && (
        <section className="px-card p-6 text-sm">
          <h2 className="mb-3 text-xl font-bold">Bana atanan oyunlar ({assignments.length})</h2>
          {assignments.length === 0 ? (
            <p className="text-muted">Henüz atanmış oyun yok.</p>
          ) : (
            <ul className="space-y-2">
              {assignments.map((a) => (
                <li key={a.assignment.id} className="flex justify-between border-b border-[var(--border)] py-1.5">
                  <span><strong>{a.game.title}</strong> ({a.teamName})</span>
                  {a.game.status === "published" && <Link href={`/oyun/${a.game.slug}`} className="underline">Oyna ↗</Link>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isManager && results && (
        <section className="px-card p-6 text-sm">
          <h2 className="mb-3 text-xl font-bold">Sıralama ({results.announced ? "Yayınlandı" : "Taslak — gizli"})</h2>
          {results.ranking.length === 0 ? (
            <p className="text-muted">Henüz kesinleştirilmiş oyun yok.</p>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Oyun</th>
                  <th className="py-2 pr-3">Skor</th>
                  <th className="py-2">Halk oyu</th>
                </tr>
              </thead>
              <tbody>
                {results.ranking.map((r) => (
                  <tr key={r.gameId} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-3 font-mono font-bold">{r.rank}</td>
                    <td className="py-2 pr-3"><strong>{r.title}</strong> ({r.teamName})</td>
                    <td className="py-2 pr-3 font-mono">{r.weightedScore.toFixed(2)} ({r.evaluationCount} jüri)</td>
                    <td className="py-2 font-mono">{r.publicVotes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </main>
  );
}
