import type { Metadata } from "next";
import { EventShell } from "@/components/panel/EventShell";
import { toLocalInput } from "@/lib/datetime";
import { getStages } from "@/modules/events/content-service";
import { StagesForm } from "@/modules/events/ui/ContentForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Etkinlik aşamaları — BAUNTEK Game Jam" };

export default async function StagesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { user, actor, event: e, unreadCount } = await loadManaged((await params).slug);
  const stages = await getStages(actor, e.id);
  return (
    <EventShell actor={actor} userName={user.fullName} event={e} active="ayarlar" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">Aşamalar</h1>
      <SettingsNav slug={e.slug} active="asamalar" />
      <section className="px-card p-6">
        <StagesForm eventId={e.id} stages={stages.map((s) => ({ kind: s.kind, startsAt: toLocalInput(s.startsAt), endsAt: toLocalInput(s.endsAt), isVisible: s.isVisible }))} />
      </section>
    </EventShell>
  );
}
