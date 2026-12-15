import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { listTeamCreativeInputs } from "@/modules/creative/service";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { getMyActiveTeam, listEventTeams, listFormationRuns, listTeamChanges } from "@/modules/teams/service";
import TeamControls, { RenameTeamForm, TeamMemberAdminForms } from "@/modules/teams/ui/TeamControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Takımlar — BAUNTEK Game Jam" };

const CHANGE_LABEL: Record<string, string> = {
  created: "Dağıtım uygulandı",
  moved: "Üye taşındı",
  removed: "Üye çıkarıldı",
};

export default async function EventTeamsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri ve eğitmen takımlar sayfasına giremez (404).
  const { user, actor } = await requireCan("team.access", { eventId: event.id });
  const isManager = can(actor, "team.manage", { eventId: event.id });

  const [teams, runs, mine, members, changes, unreadCount] = await Promise.all([
    listEventTeams(actor, event.id),
    isManager ? listFormationRuns(actor, event.id) : Promise.resolve([]),
    getMyActiveTeam(actor, event.id),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
    isManager ? listTeamChanges(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);

  const teamCreatives = mine ? await listTeamCreativeInputs(actor, event.id, mine.team.id) : [];
  const memberNames = Object.fromEntries(members.map((m) => [m.userId, m.fullName]));

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="takimlar" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{isManager ? `Takımlar (${teams.length})` : "Takımım"}</h1>

      {mine && (
        <section className="px-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Takımım: {mine.team.name}</h2>
            <span className="font-mono text-xs text-muted">{mine.members.length} aktif üye</span>
          </div>
          <ul className="space-y-1 text-sm">
            {mine.members.map((m) => (
              <li key={m.member.id}>
                <strong>{m.fullName}</strong> — <span className="font-mono text-xs text-muted">{m.member.roleInTeam}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-[var(--border)] pt-3">
            <RenameTeamForm eventId={event.id} teamId={mine.team.id} currentName={mine.team.name} />
          </div>

          {teamCreatives.length > 0 && (
            <div className="border-t border-[var(--border)] pt-4 space-y-3">
              <h3 className="text-lg font-bold">Takımın yaratıcı girdileri ({teamCreatives.length})</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {teamCreatives.map((ci) => (
                  <div key={ci.id} className="border border-[var(--border)] bg-surface-2 p-3 text-sm space-y-1.5">
                    <div className="font-bold">{ci.fullName}</div>
                    <div>Kavramlar: <strong>{ci.concepts.join(", ")}</strong></div>
                    <div className="flex items-center gap-1.5">
                      <span>Renkler:</span>
                      {ci.colors.map((hex, i) => (
                        <span key={`${ci.id}-${i}`} title={hex} className="inline-block h-4 w-4 border border-[var(--border)]" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                    <p className="italic text-muted">“{ci.sentence}”</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {!isManager && !mine && (
        <p className="px-card p-6 text-sm text-muted">Henüz bir takıma atanmadın. Takımlar kesinleştiğinde burada takım arkadaşların ve ortak yaratıcı girdileriniz görünecek.</p>
      )}

      {isManager && (
        <>
          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Dengeli takım oluşturma</h2>
            <TeamControls eventId={event.id} runs={runs} memberNames={memberNames} />
          </section>

          {teams.length > 0 && (
            <section className="px-card p-6">
              <h2 className="mb-4 text-xl font-bold">Manuel üye düzenleme (gerekçeli)</h2>
              <TeamMemberAdminForms eventId={event.id} teams={teams} />
            </section>
          )}
        </>
      )}

      {teams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Etkinlik takımları ({teams.length})</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {teams.map((t) => (
              <div key={t.id} className="px-card p-4 text-sm space-y-2">
                <h3 className="font-bold">{t.name} ({t.members.length} kişi)</h3>
                <ul className="space-y-1">
                  {t.members.map((m) => (
                    <li key={m.userId}>{m.fullName} — <span className="font-mono text-xs text-muted">{m.roleInTeam}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {isManager && changes.length > 0 && (
        <section className="px-card p-6 space-y-3 text-sm">
          <h2 className="text-xl font-bold">Takım değişiklik geçmişi ({changes.length})</h2>
          <div className="overflow-x-auto">
            <div className="relative overflow-x-auto"><table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-1.5 pr-3">Zaman</th>
                  <th className="py-1.5 pr-3">İşlem</th>
                  <th className="py-1.5 pr-3">Üye / Geçiş</th>
                  <th className="py-1.5 pr-3">Gerekçe</th>
                  <th className="py-1.5">Yapan</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((c) => (
                  <tr key={c.id} className="border-b border-[var(--border)]">
                    <td className="py-1.5 pr-3 font-mono whitespace-nowrap">
                      {formatDateTR(c.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-1.5 pr-3 font-bold">{CHANGE_LABEL[c.type] ?? c.type}</td>
                    <td className="py-1.5 pr-3">
                      {c.userName ? (
                        <>
                          <strong>{c.userName}</strong>
                          {c.fromTeamName || c.toTeamName ? (
                            <span className="ml-1 text-muted">
                              ({c.fromTeamName ?? "—"} → {c.toTeamName ?? "Dışarı"})
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-muted">Tüm etkinlik</span>
                      )}
                    </td>
                    <td className="py-1.5 pr-3 text-muted">{c.reason}</td>
                    <td className="py-1.5">{c.byUserName}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        </section>
      )}
    </EventShell>
  );
}
