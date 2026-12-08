import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { removeMemberAction } from "@/modules/identity/actions";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { roleLabel } from "@/modules/identity/roles";
import { AssignMemberForm } from "@/modules/identity/ui/AdminForms";

export const metadata: Metadata = { title: "Etkinlik üyeleri — BAUNTEK Game Jam" };

export default async function MembersPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("member.manage", { eventId: event.id }); // organizatör değilse 404
  const members = await listEventMembers(actor, event.id);
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="mb-8 mt-4 font-pixel text-3xl font-bold">Üyeler ve roller</h1>

      <section className="px-card mb-8 p-6">
        <h2 className="mb-5 text-xl font-bold">Rol ata</h2>
        <AssignMemberForm eventId={event.id} />
      </section>

      <section className="px-card overflow-x-auto p-6">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Etkinlik üyeleri</caption>
          <thead><tr className="border-b-[3px] border-ink"><th scope="col" className="py-2">Ad</th><th scope="col">E-posta</th><th scope="col">Rol</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.membershipId} className="border-b border-ink/20">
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
        </table>
      </section>
    </main>
  );
}
