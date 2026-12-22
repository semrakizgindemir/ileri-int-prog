import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHeader, dateTimeLong } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { requireUser } from "@/modules/identity/context";
import { listMyNotifications } from "@/modules/notifications/announcements";
import { MarkReadButton } from "@/modules/notifications/ui/NotificationForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bildirimler — BAUNTEK Game Jam" };

export default async function NotificationsPage() {
  const { actor } = await requireUser();
  const items = await listMyNotifications(actor);
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <>
      <PageHeader title="Bildirimler" description={items.length === 0 ? undefined : unread > 0 ? `${unread} okunmamış bildirim` : "Hepsi okundu"} />
      <Card flush>
        {items.length === 0 ? <Empty title="Bildirimin yok" icon={<Bell aria-hidden />}>Başvuru sonuçları, davetler ve duyurular burada görünür.</Empty> : (
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li key={n.id} className="flex gap-3 px-5 py-4">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? "" : "bg-accent"}`} role={n.readAt ? undefined : "img"} aria-label={n.readAt ? undefined : "Okunmadı"} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h2 className={n.readAt ? "text-muted" : "font-semibold"}>{n.title}</h2>
                    <time className="hint" dateTime={n.createdAt.toISOString()}>{formatDateTR(n.createdAt, dateTimeLong)}</time>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-muted">{n.body}</p>
                  {(n.link || !n.readAt) && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {n.link && <Link href={n.link} className="btn btn-sm">İlgili sayfayı aç</Link>}
                      {!n.readAt && <MarkReadButton notificationId={n.id} />}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
