import type { Metadata } from "next";
import Notifications from "../../_ortak/Notifications";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bildirimler — BAUNTEK Game Jam" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <Notifications base="/panel/bildirimler" sp={await searchParams} />;
}
