import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getMyActiveTeam, listEventTeams, listFormationRuns } from "@/modules/teams/service";
import TeamControls from "@/modules/teams/ui/TeamControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Takımlar — BAUNTEK Game Jam" };

export default async function EventTeamsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const isManager = can(actor, "team.manage", { eventId: event.id });

  const [teams, runs, mine] = await Promise.all([
    listEventTeams(actor, event.id),
    isManager ? listFormationRuns(actor, event.id) : Promise.resolve([]),
    getMyActiveTeam(actor, event.id),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Takımlar ({teams.length})</h1>

      {mine && (
        <section className="px-card p-5">
          <h2 className="text-xl font-bold">Takımım: {mine.team.name}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {mine.members.map((m) => (
              <li key={m.member.id}>{m.fullName} ({m.member.roleInTeam})</li>
            ))}
          </ul>
        </section>
      )}

      {isManager && (
        <section className="px-card p-6">
          <h2 className="mb-3 text-xl font-bold">Takım oluşturma</h2>
          <TeamControls eventId={event.id} runs={runs} />
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        {teams.map((t) => (
          <div key={t.id} className="px-card p-4 text-sm">
            <h3 className="font-bold">{t.name} ({t.members.length})</h3>
            <ul className="mt-2 space-y-1">
              {t.members.map((m) => (
                <li key={m.userId}>{m.fullName} — <span className="font-mono text-xs text-muted">{m.roleInTeam}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}
