import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getTeamSubmission, listGamesForEvent } from "@/modules/submissions/service";
import { getMyActiveTeam } from "@/modules/teams/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oyun teslim — BAUNTEK Game Jam" };

export default async function EventGamesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const isManager = can(actor, "submission.manage", { eventId: event.id });
  const myTeam = await getMyActiveTeam(actor, event.id);

  const [mine, allGames] = await Promise.all([
    myTeam ? getTeamSubmission(actor, event.id, myTeam.team.id) : Promise.resolve(null),
    isManager ? listGamesForEvent(actor, event.id) : Promise.resolve([]),
  ]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Oyun teslimi ve yayın</h1>

      {myTeam && mine && (
        <section className="px-card p-6 text-sm space-y-2">
          <h2 className="text-xl font-bold">Takım oyunu — {myTeam.team.name}</h2>
          {mine.game ? (
            <>
              <p><strong>{mine.game.title}</strong> ({mine.game.status}) — {mine.versions.length} sürüm</p>
              {mine.game.status === "published" && (
                <Link href={`/oyun/${mine.game.slug}`} className="underline">Kalıcı oyun sayfasını aç ↗</Link>
              )}
            </>
          ) : (
            <p className="text-muted">Henüz oyun kaydı oluşturulmadı.</p>
          )}
        </section>
      )}

      {isManager && (
        <section className="px-card p-6 text-sm">
          <h2 className="mb-3 text-xl font-bold">Tüm oyunlar ({allGames.length})</h2>
          <ul className="space-y-2">
            {allGames.map(({ game, teamName }) => (
              <li key={game.id} className="flex justify-between border-b border-[var(--border)] py-1.5">
                <span><strong>{game.title}</strong> ({teamName})</span>
                <span className="font-mono">{game.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
