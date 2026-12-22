import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/panel/ui";
import { getSettings } from "@/modules/events/service";
import { SettingsForm } from "@/modules/events/ui/EventForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Kontenjan ve kurallar — BAUNTEK Game Jam" };

export default async function RulesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const settings = await getSettings(actor, e.id);
  return (
    <>
      <PageHeader title="Ayarlar" description="Kontenjan, seçim eşikleri, süreler ve dosya sınırları." />
      <SettingsNav slug={e.slug} active="kurallar" />
      <Card title="Kontenjan ve kurallar"><SettingsForm eventId={e.id} fields={settings} /></Card>
    </>
  );
}
