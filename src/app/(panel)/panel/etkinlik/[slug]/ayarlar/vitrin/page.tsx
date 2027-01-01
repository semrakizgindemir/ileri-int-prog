import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import { listShowcase } from "@/modules/events/content-service";
import { SHOWCASE_LABELS } from "@/modules/events/labels";
import { SHOWCASE_KINDS } from "@/modules/events/schema";
import { NewShowcaseForm, ShowcaseItemEditor } from "@/modules/events/ui/ContentForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Etkinlik vitrini — BAUNTEK Game Jam" };

export default async function ShowcasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const items = await listShowcase(actor, e.id);
  return (
    <>
      <PageHeader title="Etkinlik ayarları" description="Etkinlik sayfasında herkese açık görünen içerik. Kullanıcı hesaplarına veya yetkilere bağlı değildir." />
      <SettingsNav slug={e.slug} active="vitrin" />
      {SHOWCASE_KINDS.map((kind) => {
        const list = items.filter((i) => i.kind === kind);
        return (
          <Card
            key={kind}
            id={`h-${kind}`}
            title={SHOWCASE_LABELS[kind].plural}
            flush={list.length > 0}
            actions={
              <Modal className="btn btn-sm" trigger={<><Plus aria-hidden />Yeni kayıt</>} triggerLabel={`${SHOWCASE_LABELS[kind].plural}: yeni kayıt`} title={`${SHOWCASE_LABELS[kind].plural}: yeni kayıt`}>
                <NewShowcaseForm eventId={e.id} kind={kind} />
              </Modal>
            }
          >
            {list.length === 0 ? <p className="text-muted">Henüz kayıt yok.</p> : (
              <div className="divide-y divide-line">
                {list.map((i) => (
                  <ShowcaseItemEditor key={i.id} v={{ id: i.id, kind, title: i.title, body: i.body ?? "", url: i.url ?? "", imageUrl: i.imageUrl ?? "", sortOrder: i.sortOrder, isVisible: i.isVisible }} />
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </>
  );
}
