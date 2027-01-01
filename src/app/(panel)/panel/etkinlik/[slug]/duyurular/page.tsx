import { Megaphone, Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ROLE_LABELS } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, dateTime, paged } from "@/components/panel/ui";
import LongText from "@/components/ui/LongText";
import Modal from "@/components/ui/Modal";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import type { Role } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventAnnouncements } from "@/modules/notifications/announcements";
import { CreateAnnouncementForm } from "@/modules/notifications/ui/NotificationForms";
import { DispatchDueAnnouncementsButton } from "@/modules/notifications/ui/OutboxControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Duyurular — BAUNTEK Game Jam" };

export default async function EventAnnouncementsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("announcement.manage", { eventId: event.id });
  const list = await listEventAnnouncements(actor, event.id);

  const { rows, pager } = paged(list, sp, `/panel/etkinlik/${slug}/duyurular`);
  return (
    <>
      <PageHeader
        title="Duyurular"
        description="Etkinlik üyelerine panel bildirimi ve isteğe bağlı e-posta gönder."
        actions={
          <>
            {list.some((a) => a.status !== "sent") && <DispatchDueAnnouncementsButton eventId={event.id} />}
            <Modal className="btn btn-primary" trigger={<><Plus aria-hidden />Yeni duyuru</>} title="Yeni duyuru"><CreateAnnouncementForm eventId={event.id} /></Modal>
          </>
        }
      />
      <Card flush>
        {list.length === 0 ? <Empty title="Henüz duyuru yok" icon={<Megaphone aria-hidden />}>{event.status === "archived" ? "Bu etkinlikte duyuru yapılmamış." : "İlk duyuruyu sağ üstteki düğmeyle oluştur."}</Empty> : (
          <ul className="divide-y divide-line">
            {rows.map((a) => (
              <li key={a.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">{a.title}</h2>
                  <Badge tone={a.status === "sent" ? "ok" : "warn"}>{a.status === "sent" ? "Gönderildi" : "Planlandı"}</Badge>
                </div>
                <LongText className="mt-1 text-muted">{a.body}</LongText>
                <p className="mt-2 hint">
                  {formatDateTR(a.publishAt, dateTime)} · {a.audienceRoles.length === 0 ? "Tüm etkinlik üyeleri" : a.audienceRoles.map((r) => ROLE_LABELS[r as Role] ?? r).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        )}
        {pager}
      </Card>
    </>
  );
}
