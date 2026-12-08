import type { Metadata } from "next";
import Link from "next/link";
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
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href={`/panel/etkinlik/${e.slug}`} className="text-sm font-medium underline underline-offset-4">← {e.name}</Link>
      <h1 className="mb-6 mt-4 font-pixel text-3xl font-bold">Aşamalar</h1>
      <SettingsNav slug={e.slug} active="asamalar" />
      <section className="px-card p-6">
        <StagesForm eventId={e.id} stages={stages.map((s) => ({ kind: s.kind, startsAt: toLocalInput(s.startsAt), endsAt: toLocalInput(s.endsAt), isVisible: s.isVisible }))} />
      </section>
    </main>
  );
}
