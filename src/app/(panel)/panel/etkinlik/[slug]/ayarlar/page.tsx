import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/panel/ui";
import { toLocalInput } from "@/lib/datetime";
import ArchiveEventButton from "@/modules/archive/ui/ArchiveEventButton";
import { EventInfoForm } from "@/modules/events/ui/EventForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "./_load";

export const metadata: Metadata = { title: "Etkinlik ayarları — BAUNTEK Game Jam" };

export default async function EventSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { event: e } = await loadManaged((await params).slug);
  return (
    <>
      <PageHeader title="Etkinlik ayarları" description="Etkinliğin bilgileri, durumu ve tarihleri." />
      <SettingsNav slug={e.slug} active="genel" />
      <Card title="Bilgiler ve tarihler">
        <EventInfoForm v={{
          id: e.id, name: e.name, year: e.year, status: e.status, kind: e.kind ?? "", tagline: e.tagline ?? "",
          description: e.description ?? "", rules: e.rules ?? "", location: e.location ?? "", contact: e.contact ?? "",
          applicationDeadline: toLocalInput(e.applicationDeadline), startsAt: toLocalInput(e.startsAt), endsAt: toLocalInput(e.endsAt),
        }} />
      </Card>
      <Card title="Kalıcı arşiv"><ArchiveEventButton eventId={e.id} status={e.status} /></Card>
    </>
  );
}
