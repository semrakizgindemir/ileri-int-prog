import { Search, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ROLE_LABELS } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, Pager, Table } from "@/components/panel/ui";
import ActionForm from "@/components/ui/ActionForm";
import ConfirmButton from "@/components/ui/ConfirmButton";
import Modal from "@/components/ui/Modal";
import { setActiveAction } from "@/modules/identity/actions";
import { pageNumber, paginate } from "@/lib/paginate";
import { requireCan } from "@/modules/identity/context";
import { listUsersWithRoles } from "@/modules/identity/service";
import FilterForm from "@/components/ui/FilterForm";
import { CreateUserForm, ResendActivationButton } from "@/modules/identity/ui/AdminForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kullanıcılar — BAUNTEK Game Jam" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; sayfa?: string }> }) {
  const sp = await searchParams;
  const { actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const all = await listUsersWithRoles(actor, sp.q);
  const { rows: users, page, pages } = paginate(all, pageNumber(sp.sayfa));
  return (
    <>
      <PageHeader
        title="Kullanıcılar"
        description="Hesapları aç, ara, etkinleştir veya pasifleştir."
        actions={
          <Modal className="btn btn-primary" trigger={<><UserPlus aria-hidden />Yeni hesap</>} title="Yeni hesap" description="Kişiye parolasını belirlemesi için aktivasyon e-postası gider.">
            <CreateUserForm />
          </Modal>
        }
      />
      <Card flush>
        <FilterForm role="search" className="flex flex-wrap items-center gap-2 border-b border-line py-3">
          <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Ad veya e-posta ara…" aria-label="Kullanıcı ara" className="input input-sm min-w-0 flex-1 sm:max-w-xs" />
          <button type="submit" className="btn btn-sm"><Search aria-hidden />Ara</button>
          {sp.q && <Link href="/panel/yonetim/kullanicilar" className="btn btn-ghost btn-sm">Temizle</Link>}
          <span className="hint ml-auto">{all.length} kullanıcı</span>
        </FilterForm>
        {users.length === 0 ? <Empty title="Eşleşen kullanıcı yok">Farklı bir ad veya e-posta dene.</Empty> : (
          <Table caption="Kullanıcı listesi">
            <thead><tr><th scope="col">Kullanıcı</th><th scope="col">Etkinlik rolleri</th><th scope="col">Durum</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="font-medium">{u.fullName}</div>
                    <div className="hint">{u.email}</div>
                  </td>
                  <td>
                    {u.isSystemAdmin && <div>Sistem yöneticisi</div>}
                    {u.eventRoles.length === 0 ? !u.isSystemAdmin && <span className="text-muted">—</span> : (
                      <ul className="min-w-56 space-y-0.5">
                        {u.eventRoles.map((r, i) => <li key={i}>{ROLE_LABELS[r.role]} <span className="text-muted">· {r.eventName}</span></li>)}
                      </ul>
                    )}
                  </td>
                  <td>{!u.isActive ? <Badge>Pasif</Badge> : u.hasPassword ? <Badge tone="ok">Aktif</Badge> : <Badge tone="warn">Aktivasyon bekliyor</Badge>}</td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {u.isActive && !u.hasPassword && <ResendActivationButton userId={u.id} />}
                      {u.id !== actor.userId && (
                        <ActionForm action={setActiveAction}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
                          {u.isActive
                            ? <ConfirmButton className="btn btn-sm" message={`${u.fullName} pasifleştirilecek. Açık oturumları kapanır ve giriş yapamaz.`} confirmLabel="Pasifleştir">Pasifleştir</ConfirmButton>
                            : <button type="submit" className="btn btn-sm">Etkinleştir</button>}
                        </ActionForm>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pager page={page} hasNext={page < pages} info={`Sayfa ${page} / ${pages}`} href={(n) => `/panel/yonetim/kullanicilar?${new URLSearchParams({ ...(sp.q && { q: sp.q }), sayfa: String(n) })}`} />
      </Card>
    </>
  );
}
