import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar } from "@/components/panel/EventShell";
import { setActiveAction } from "@/modules/identity/actions";
import { requireCan } from "@/modules/identity/context";
import { listUsers } from "@/modules/identity/service";
import { CreateUserForm } from "@/modules/identity/ui/AdminForms";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const metadata: Metadata = { title: "Kullanıcılar — BAUNTEK Game Jam" };

export default async function UsersPage() {
  const { user, actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const [users, unreadCount] = await Promise.all([listUsers(actor), countUnreadNotifications(actor)]);
  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel="Sistem Yönetimi" unreadCount={unreadCount} />
      <main className="mx-auto max-w-4xl px-4 py-10">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <h1 className="mb-8 mt-4 font-pixel text-3xl font-bold">Kullanıcılar</h1>

        <section className="px-card mb-8 p-6">
          <h2 className="mb-5 text-xl font-bold">Yeni hesap</h2>
          <CreateUserForm />
        </section>

        <section className="px-card overflow-x-auto p-6">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Kullanıcı listesi</caption>
            <thead><tr className="border-b-[3px] border-ink"><th scope="col" className="py-2">Ad</th><th scope="col">E-posta</th><th scope="col">Durum</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-ink/20">
                  <td className="py-2 font-medium">{u.fullName}{u.isSystemAdmin ? " (yönetici)" : ""}</td>
                  <td className="font-mono">{u.email}</td>
                  <td>{!u.isActive ? "Pasif" : u.hasPassword ? "Aktif" : "Aktivasyon bekliyor"}</td>
                  <td className="text-right">
                    {u.id !== actor.userId && (
                      <form action={setActiveAction}>
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
                        <button type="submit" className="px-btn px-3 py-1">{u.isActive ? "Pasifleştir" : "Etkinleştir"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
