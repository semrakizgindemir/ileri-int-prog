import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import Notifications from "../../../_ortak/Notifications";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bildirimler — BAUNTEK Game Jam" };

export default async function EventNotificationsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const event = await getEventBySlug((await params).slug);
  if (!event) notFound();
  await requireCan("event.panel.access", { eventId: event.id });
  return <Notifications base={`/panel/etkinlik/${(await params).slug}/bildirimler`} sp={await searchParams} />;
}
