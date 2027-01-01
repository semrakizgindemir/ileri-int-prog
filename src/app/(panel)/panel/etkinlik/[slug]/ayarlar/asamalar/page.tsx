import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/panel/ui";
import { toLocalInput } from "@/lib/datetime";
import { getStages } from "@/modules/events/content-service";
import { StagesForm } from "@/modules/events/ui/ContentForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Etkinlik aşamaları — BAUNTEK Game Jam" };

export default async function StagesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const stages = await getStages(actor, e.id);
  return (
    <>
      <PageHeader title="Etkinlik ayarları" description="Etkinlik sayfasındaki takvimin adımları." />
      <SettingsNav slug={e.slug} active="asamalar" />
      <Card title="Aşamalar">
        <StagesForm eventId={e.id} stages={stages.map((s) => ({ kind: s.kind, startsAt: toLocalInput(s.startsAt), endsAt: toLocalInput(s.endsAt), isVisible: s.isVisible }))} />
      </Card>
    </>
  );
}
