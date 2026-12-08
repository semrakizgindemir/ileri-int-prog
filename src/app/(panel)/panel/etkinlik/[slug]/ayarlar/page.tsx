import type { Metadata } from "next";
import Link from "next/link";
import { toLocalInput } from "@/lib/datetime";
import { getSettings } from "@/modules/events/service";
import { EventInfoForm, SettingsForm } from "@/modules/events/ui/EventForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "./_load";

export const metadata: Metadata = { title: "Etkinlik ayarları — BAUNTEK Game Jam" };

export default async function EventSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const settings = await getSettings(actor, e.id);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href={`/panel/etkinlik/${e.slug}`} className="text-sm font-medium underline underline-offset-4">← {e.name}</Link>
      <div className="mb-6 mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-pixel text-3xl font-bold">Etkinlik ayarları</h1>
        <Link href={`/etkinlik/${e.slug}`} className="px-btn bg-surface px-4 py-2 text-sm">Sayfayı önizle ↗</Link>
      </div>
      <SettingsNav slug={e.slug} active="genel" />

      <section className="px-card mb-8 p-6">
        <h2 className="mb-5 text-xl font-bold">Bilgiler ve tarihler</h2>
        <EventInfoForm v={{
          id: e.id, name: e.name, year: e.year, status: e.status, kind: e.kind ?? "", tagline: e.tagline ?? "",
          description: e.description ?? "", rules: e.rules ?? "",
          applicationDeadline: toLocalInput(e.applicationDeadline), startsAt: toLocalInput(e.startsAt), endsAt: toLocalInput(e.endsAt),
        }} />
      </section>

      <section className="px-card p-6">
        <h2 className="mb-5 text-xl font-bold">Kontenjan ve eşikler</h2>
        <SettingsForm eventId={e.id} fields={settings} />
      </section>
    </main>
  );
}
