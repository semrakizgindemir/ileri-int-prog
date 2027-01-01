import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/panel/ui";
import { listQuestions } from "@/modules/applications/service";
import QuestionManager from "@/modules/applications/ui/QuestionManager";
import { getSettings } from "@/modules/events/service";
import { SettingsForm } from "@/modules/events/ui/EventForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Kontenjan ve kurallar — BAUNTEK Game Jam" };

export default async function RulesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const [settings, questions] = await Promise.all([getSettings(actor, e.id), listQuestions(e.id)]);
  return (
    <>
      <PageHeader title="Etkinlik ayarları" description="Kontenjan, seçim eşikleri, süreler ve dosya sınırları." />
      <SettingsNav slug={e.slug} active="kurallar" />
      <Card title="Kontenjan ve kurallar"><SettingsForm eventId={e.id} fields={settings} /></Card>
      <Card title="Ek başvuru soruları" description="Başvuru formunun sonunda sorulur; yanıtlar aday inceleme ekranında görünür.">
        <QuestionManager eventId={e.id} questions={questions} />
      </Card>
    </>
  );
}
