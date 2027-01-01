import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug, getEventProgress } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { areResultsAnnounced } from "@/modules/judging/service";
import Instructor from "./_simdi/Instructor";
import Juror from "./_simdi/Juror";
import { Lead, PhaseStrip } from "./_simdi/Lead";
import Organizer from "./_simdi/Organizer";
import Participant from "./_simdi/Participant";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Şimdi — BAUNTEK Game Jam" };

/** Etkinlik çalışma alanının ilk ekranı: role göre "şu an ne yapmalıyım". */
export default async function EventPanelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Etkinlikte rolü olmayan herkes için 404: etkinliğin varlığı bile sızdırılmaz (kabul 07).
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const r = { eventId: event.id }, now = new Date();
  const announced = await areResultsAnnounced(event.id), progress = await getEventProgress(event, announced);
  const props = {
    actor, event, now, announced, base: `/panel/etkinlik/${event.slug}`, phase: progress.phase,
    clock: progress.next && { at: progress.next.at, label: `${progress.next.label.toLocaleLowerCase("tr-TR")} kalan` },
  };

  // Birden çok rolü olan kişi yetkisi en geniş olanı görür; diğer işleri menüdedir.
  if (can(actor, "event.manage", r)) return <Organizer {...props} />;
  if (can(actor, "training.teach", r)) return <Instructor {...props} />;
  if (can(actor, "judging.score", r)) return <Juror {...props} />;
  if (can(actor, "creative.submit", r)) return <Participant {...props} />;
  return <Lead title={event.name} note={event.tagline} clock={props.clock}><PhaseStrip phase={progress.phase} /></Lead>;
}
