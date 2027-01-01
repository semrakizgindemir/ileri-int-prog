import { UserPlus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Empty, PageHeader, Table, paged } from "@/components/panel/ui";
import ActionForm from "@/components/ui/ActionForm";
import ConfirmButton from "@/components/ui/ConfirmButton";
import Modal from "@/components/ui/Modal";
import { getEventBySlug } from "@/modules/events/service";
import { removeMemberAction } from "@/modules/identity/actions";
import { requireCan } from "@/modules/identity/context";
import { roleLabel } from "@/modules/identity/roles";
import { listAssignableUsers, listEventMembers } from "@/modules/identity/service";
import { AssignMemberForm } from "@/modules/identity/ui/AdminForms";

export const metadata: Metadata = { title: "Etkinlik üyeleri — BAUNTEK Game Jam" };

export default async function MembersPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("member.manage", { eventId: event.id }); // organizatör değilse 404
  const [members, assignable] = await Promise.all([listEventMembers(actor, event.id), listAssignableUsers(actor, event.id)]);
  const { rows, pager } = paged(members, sp, `/panel/etkinlik/${slug}/uyeler`);
  return (
    <>
      <PageHeader
        title="Üyeler ve roller"
        description={`${members.length} rol ataması. Roller yalnızca bu etkinlikte geçerlidir.`}
        actions={
          <Modal className="btn btn-primary" trigger={<><UserPlus aria-hidden />Rol ata</>} title="Rol ata">
            <AssignMemberForm eventId={event.id} suggestions={assignable} />
          </Modal>
        }
      />
      <Card flush>
        {members.length === 0 ? <Empty title="Henüz üye yok" icon={<UsersRound aria-hidden />}>Organizatör, eğitmen ve jüri rollerini buradan ata.</Empty> : (
          <Table caption="Etkinlik üyeleri">
            <thead><tr><th scope="col">Üye</th><th scope="col">Rol</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.membershipId}>
                  <td><div className="font-medium">{m.fullName}</div><div className="hint">{m.email}</div></td>
                  <td>{roleLabel(m.role)}</td>
                  <td className="text-right">
                    <ActionForm action={removeMemberAction}>
                      <input type="hidden" name="membershipId" value={m.membershipId} />
                      <ConfirmButton className="btn btn-ghost btn-sm" message={`${m.fullName} için ${roleLabel(m.role)} rolü kaldırılacak. Bu role bağlı erişim hemen kapanır.`} confirmLabel="Rolü kaldır">Kaldır</ConfirmButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {pager}
      </Card>
    </>
  );
}
