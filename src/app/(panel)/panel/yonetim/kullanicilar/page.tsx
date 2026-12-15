import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar, ROLE_LABELS } from "@/components/panel/EventShell";
import { setActiveAction } from "@/modules/identity/actions";
import { requireCan } from "@/modules/identity/context";
import { listUsersWithRoles } from "@/modules/identity/service";
import { CreateUserForm, ResendActivationButton } from "@/modules/identity/ui/AdminForms";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kullanıcılar — BAUNTEK Game Jam" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const { user, actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const [users, unreadCount] = await Promise.all([listUsersWithRoles(actor, sp.q), countUnreadNotifications(actor)]);
  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel="Sistem Yönetimi" unreadCount={unreadCount} />
      <main className="mx-auto max-w-5xl px-4 py-10 space-y-6">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <h1 className="font-pixel text-3xl font-bold">Kullanıcılar</h1>

        <section className="px-card p-6">
          <h2 className="mb-5 text-xl font-bold">Yeni hesap</h2>
          <CreateUserForm />
        </section>

        <form method="get" className="px-card flex flex-wrap gap-3 p-4">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Ad veya e-posta ara…" className="min-w-[220px] flex-1 border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm" />
          <button type="submit" className="px-btn bg-surface px-4 py-1.5 text-sm">Ara</button>
          {sp.q && <Link href="/panel/yonetim/kullanicilar" className="px-btn bg-surface px-4 py-1.5 text-sm">Temizle</Link>}
        </form>

        <section className="px-card overflow-x-auto p-6">
          <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
            <caption className="sr-only">Kullanıcı listesi</caption>
            <thead>
              <tr className="border-b-[3px] border-[var(--border)]">
                <th scope="col" className="py-2 pr-3">Ad</th>
                <th scope="col" className="pr-3">E-posta</th>
                <th scope="col" className="pr-3">Etkinlik rolleri</th>
                <th scope="col" className="pr-3">Durum</th>
                <th scope="col"><span className="sr-only">İşlem</span></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-line">
                  <td className="py-2.5 pr-3 font-medium">{u.fullName}{u.isSystemAdmin ? " (yönetici)" : ""}</td>
                  <td className="pr-3 font-mono text-xs">{u.email}</td>
                  <td className="pr-3 text-xs text-muted">
                    {u.eventRoles.length === 0
                      ? "—"
                      : u.eventRoles.map((r, i) => (
                          <span key={i} className="mr-1.5 inline-block border border-[var(--border)] bg-surface-2 px-1.5 py-0.5 font-mono text-[11px]">
                            {r.eventName}: {ROLE_LABELS[r.role]}
                          </span>
                        ))}
                  </td>
                  <td className="pr-3 text-xs">{!u.isActive ? "Pasif" : u.hasPassword ? "Aktif" : "Aktivasyon bekliyor"}</td>
                  <td className="text-right space-x-2 whitespace-nowrap">
                    {u.isActive && !u.hasPassword && <ResendActivationButton userId={u.id} />}
                    {u.id !== actor.userId && (
                      <form action={setActiveAction} className="inline">
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
                        <button type="submit" className="px-btn px-3 py-1 text-xs">{u.isActive ? "Pasifleştir" : "Etkinleştir"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      </main>
    </div>
  );
}
