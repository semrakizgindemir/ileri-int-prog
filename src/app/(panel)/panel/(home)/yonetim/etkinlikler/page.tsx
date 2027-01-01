import { CalendarRange, Plus, Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EVENT_STATUS } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, Table } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import { listEventsForAdmin } from "@/modules/events/service";
import { CreateEventForm } from "@/modules/events/ui/EventForms";
import { requireCan } from "@/modules/identity/context";

export const metadata: Metadata = { title: "Etkinlikler — BAUNTEK Game Jam" };

export default async function EventsAdminPage() {
  const { actor } = await requireCan("event.create"); // sistem yöneticisi değilse 404
  const events = await listEventsForAdmin(actor);
  return (
    <>
      <PageHeader
        title="Etkinlikler"
        description="Her yılın etkinliği ayrı bir çalışma alanıdır."
        actions={
          <Modal className="btn btn-primary" trigger={<><Plus aria-hidden />Yeni etkinlik</>} title="Yeni etkinlik" description="Taslak olarak açılır, yayınlayana kadar sitede görünmez.">
            <CreateEventForm previous={events.map((e) => [e.id, `${e.name} (${e.year})`] as const)} />
          </Modal>
        }
      />
      <Card flush>
        {events.length === 0 ? <Empty title="Henüz etkinlik yok" icon={<CalendarRange aria-hidden />}>Sağ üstteki düğmeyle ilk etkinliği aç.</Empty> : (
          <Table caption="Etkinlik listesi">
            <thead><tr><th scope="col">Etkinlik</th><th scope="col">Yıl</th><th scope="col">Adres</th><th scope="col">Durum</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="font-medium">{e.name}</td>
                  <td>{e.year}</td>
                  <td className="text-muted">/{e.slug}</td>
                  <td><Badge tone={EVENT_STATUS[e.status]?.tone}>{EVENT_STATUS[e.status]?.label ?? e.status}</Badge></td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <Link href={`/panel/etkinlik/${e.slug}`} className="btn btn-sm">Aç</Link>
                      <Link href={`/panel/etkinlik/${e.slug}/ayarlar`} className="btn btn-ghost btn-icon btn-sm" aria-label={`${e.name} ayarları`} title="Ayarlar"><Settings aria-hidden /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
