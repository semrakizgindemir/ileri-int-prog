import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar, workspaceTitleFor } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { requireUser } from "@/modules/identity/context";
import { countUnreadNotifications, listMyNotifications } from "@/modules/notifications/announcements";
import { MarkReadButton } from "@/modules/notifications/ui/NotificationForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bildirimler — BAUNTEK Game Jam" };

export default async function NotificationsPage() {
  const { user, actor } = await requireUser();
  const [items, unreadCount] = await Promise.all([listMyNotifications(actor), countUnreadNotifications(actor)]);

  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel={workspaceTitleFor(actor)} unreadCount={unreadCount} />
      <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-pixel text-3xl font-bold">Bildirimler</h1>
          <span className="font-mono text-xs text-muted">{unreadCount} okunmamış · toplam {items.length}</span>
        </div>

        {items.length === 0 ? (
          <p className="px-card p-6 text-sm text-muted">Henüz bildirimin yok.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((n) => (
              <li key={n.id} className={`px-card p-5 text-sm space-y-2 ${n.readAt ? "opacity-75" : "border-accent"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold">
                      {!n.readAt && <span className="mr-2 inline-block h-2 w-2 bg-accent align-middle" aria-label="Okunmadı" />}
                      {n.title}
                    </h2>
                    <div className="font-mono text-xs text-muted">
                      {formatDateTR(n.createdAt, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  {!n.readAt ? (
                    <MarkReadButton notificationId={n.id} />
                  ) : (
                    <span className="font-mono text-xs text-muted">Okundu</span>
                  )}
                </div>
                <p className="whitespace-pre-line">{n.body}</p>
                {n.link && (
                  <p className="pt-1">
                    <Link href={n.link} className="text-xs font-bold underline underline-offset-4">İlgili sayfayı aç →</Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
