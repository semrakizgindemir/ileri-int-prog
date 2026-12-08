import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { getEffectiveDeadline, getTeamWorkspace, getVisibleTheme, listEventSupportRequests } from "@/modules/jam/service";
import { getMyActiveTeam } from "@/modules/teams/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Game Jam — BAUNTEK Game Jam" };

export default async function EventJamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const isManager = can(actor, "jam.manage", { eventId: event.id });

  const [themeInfo, deadline, myTeam, supportAll] = await Promise.all([
    getVisibleTheme(actor, event.id),
    getEffectiveDeadline(event.id),
    getMyActiveTeam(actor, event.id),
    can(actor, "jam.support", { eventId: event.id }) ? listEventSupportRequests(actor, event.id) : Promise.resolve([]),
  ]);
  const workspace = myTeam ? await getTeamWorkspace(actor, event.id, myTeam.team.id) : null;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Game Jam süreci</h1>

      <section className="px-card p-6 space-y-2 text-sm">
        <h2 className="text-xl font-bold">Yarışma teması</h2>
        {themeInfo.theme ? (
          <p className="text-lg font-bold">{themeInfo.theme}{!themeInfo.revealed ? " (Henüz açılmadı — organizatör önizlemesi)" : ""}</p>
        ) : themeInfo.revealAt ? (
          <p className="text-muted">Tema {formatDateTR(themeInfo.revealAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} tarihinde otomatik açılacak.</p>
        ) : (
          <p className="text-muted">Tema henüz tanımlanmadı.</p>
        )}
        {deadline.effectiveDeadline && (
          <p className="font-mono text-xs text-muted">
            Teslim son tarihi: {formatDateTR(deadline.effectiveDeadline, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
            {deadline.extendedDeadline ? ` (uzatıldı: ${deadline.extendedReason})` : ""}
          </p>
        )}
      </section>

      {myTeam && workspace && (
        <section className="px-card p-6 space-y-4 text-sm">
          <h2 className="text-xl font-bold">Takım alanı — {myTeam.team.name}</h2>
          <div>
            <strong>Görevler ({workspace.tasks.length}):</strong>
            <ul className="mt-1 space-y-1">
              {workspace.tasks.map((t) => <li key={t.id}>[{t.status}] {t.title}</li>)}
            </ul>
          </div>
          <div>
            <strong>Devlog ({workspace.devlogs.length}):</strong>
            <ul className="mt-1 space-y-1">
              {workspace.devlogs.map((d) => <li key={d.entry.id}><strong>{d.authorName}:</strong> {d.entry.body}</li>)}
            </ul>
          </div>
        </section>
      )}

      {isManager && supportAll.length > 0 && (
        <section className="px-card p-6 text-sm">
          <h2 className="mb-2 text-xl font-bold">Destek talepleri ({supportAll.length})</h2>
          <ul className="space-y-1.5">
            {supportAll.map((s) => <li key={s.id}>[{s.status}] <strong>{s.subject}</strong> — {s.body}</li>)}
          </ul>
        </section>
      )}
    </main>
  );
}
