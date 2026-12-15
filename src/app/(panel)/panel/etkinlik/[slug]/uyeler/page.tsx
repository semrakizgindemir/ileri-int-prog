import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { getEventBySlug } from "@/modules/events/service";
import { removeMemberAction } from "@/modules/identity/actions";
import { requireCan } from "@/modules/identity/context";
import { listAssignableUsers, listEventMembers } from "@/modules/identity/service";
import { roleLabel } from "@/modules/identity/roles";
import { AssignMemberForm } from "@/modules/identity/ui/AdminForms";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const metadata: Metadata = { title: "Etkinlik üyeleri — BAUNTEK Game Jam" };

export default async function MembersPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("member.manage", { eventId: event.id }); // organizatör değilse 404
  const [members, assignable, unreadCount] = await Promise.all([
    listEventMembers(actor, event.id),
    listAssignableUsers(actor, event.id),
    countUnreadNotifications(actor),
  ]);
  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="uyeler" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">Üyeler ve roller</h1>

      <section className="px-card p-6">
        <h2 className="mb-5 text-xl font-bold">Rol ata</h2>
        <AssignMemberForm eventId={event.id} suggestions={assignable} />
      </section>

      <section className="px-card p-6">
        <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
          <caption className="sr-only">Etkinlik üyeleri</caption>
          <thead><tr className="border-b-[3px] border-[var(--border)]"><th scope="col" className="py-2">Ad</th><th scope="col">E-posta</th><th scope="col">Rol</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.membershipId} className="border-b border-line">
                <td className="py-2 font-medium">{m.fullName}</td>
                <td className="font-mono">{m.email}</td>
                <td>{roleLabel(m.role)}</td>
                <td className="text-right">
                  <form action={removeMemberAction}>
                    <input type="hidden" name="membershipId" value={m.membershipId} />
                    <button type="submit" className="px-btn px-3 py-1">Kaldır</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
    </EventShell>
  );
}
