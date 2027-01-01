import { Bell } from "lucide-react";
import Link from "next/link";
import { Card, Empty, PageHeader, dateTimeLong, paged } from "@/components/panel/ui";
import LongText from "@/components/ui/LongText";
import { formatDateTR } from "@/lib/datetime";
import { requireUser } from "@/modules/identity/context";
import { listMyNotifications } from "@/modules/notifications/announcements";
import { MarkReadButton } from "@/modules/notifications/ui/NotificationForms";

/** Bildirim listesi. Panel ana sayfasında ve etkinliğin içinde aynıdır; etkinlikten açılınca etkinlik menüsü yerinde kalır. */
export default async function Notifications({ base, sp }: { base: string; sp: Record<string, string | undefined> }) {
  const { actor } = await requireUser();
  const items = await listMyNotifications(actor);
  const unread = items.filter((n) => !n.readAt).length;

  const { rows, pager } = paged(items, sp, base, 20);
  return (
    <>
      <PageHeader title="Bildirimler" description={items.length === 0 ? undefined : unread > 0 ? `${unread} okunmamış bildirim` : "Hepsi okundu"} />
      <Card flush>
        {items.length === 0 ? <Empty title="Bildirimin yok" icon={<Bell aria-hidden />}>Başvuru sonuçları, davetler ve duyurular burada görünür.</Empty> : (
          <ul className="divide-y divide-line">
            {rows.map((n) => (
              <li key={n.id} className="flex gap-3 py-4">
                <span className={`mt-2 size-2 shrink-0 ${n.readAt ? "" : "bg-accent"}`} role={n.readAt ? undefined : "img"} aria-label={n.readAt ? undefined : "Okunmadı"} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h2 className={n.readAt ? "text-muted" : "font-semibold"}>{n.title}</h2>
                    <time className="hint" dateTime={n.createdAt.toISOString()}>{formatDateTR(n.createdAt, dateTimeLong)}</time>
                  </div>
                  <LongText className="mt-1 text-muted">{n.body}</LongText>
                  {(n.link || !n.readAt) && (
                    <div className={`mt-2 flex flex-wrap items-center gap-2 ${n.link ? "" : "-ml-4"}`}>
                      {n.link && <Link href={n.link} className="btn btn-sm">İlgili sayfayı aç</Link>}
                      {!n.readAt && <MarkReadButton notificationId={n.id} />}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {pager}
      </Card>
    </>
  );
}
