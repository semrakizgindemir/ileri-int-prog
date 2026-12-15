import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar } from "@/components/panel/EventShell";
import { listEventsForAdmin } from "@/modules/events/service";
import { CreateEventForm } from "@/modules/events/ui/EventForms";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const metadata: Metadata = { title: "Etkinlikler — BAUNTEK Game Jam" };
const STATUS: Record<string, string> = { draft: "Taslak", published: "Yayında", archived: "Arşivde" };

export default async function EventsAdminPage() {
  const { user, actor } = await requireCan("event.create"); // sistem yöneticisi değilse 404
  const [events, unreadCount] = await Promise.all([listEventsForAdmin(actor), countUnreadNotifications(actor)]);
  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel="Sistem Yönetimi" unreadCount={unreadCount} />
      <main className="mx-auto max-w-4xl px-4 py-10">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <h1 className="mb-8 mt-4 font-pixel text-3xl font-bold">Etkinlikler</h1>
        <section className="px-card mb-8 p-6">
          <h2 className="mb-5 text-xl font-bold">Yeni etkinlik</h2>
          <CreateEventForm />
        </section>
        <section className="px-card overflow-x-auto p-6">
          <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
            <caption className="sr-only">Etkinlik listesi</caption>
            <thead><tr className="border-b-[3px] border-[var(--border)]"><th scope="col" className="py-2">Ad</th><th scope="col">Yıl</th><th scope="col">Durum</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-b border-[var(--line)]">
                  <td className="py-2 font-medium">{e.name}</td><td className="font-mono">{e.year}</td><td>{STATUS[e.status]}</td>
                  <td className="text-right space-x-2">
                    <Link href={`/panel/etkinlik/${e.slug}`} className="px-btn bg-surface px-3 py-1">Panel</Link>
                    <Link href={`/panel/etkinlik/${e.slug}/ayarlar`} className="px-btn px-3 py-1">Ayarlar</Link>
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
