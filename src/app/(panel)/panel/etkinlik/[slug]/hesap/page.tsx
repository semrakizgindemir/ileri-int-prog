import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import Account from "../../../_ortak/Account";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hesabım — BAUNTEK Game Jam" };

export default async function EventAccountPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getEventBySlug((await params).slug);
  if (!event) notFound();
  await requireCan("event.panel.access", { eventId: event.id });
  return <Account />;
}
