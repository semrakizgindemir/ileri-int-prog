import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { toLocalInput } from "@/lib/datetime";
import { requireUser } from "@/modules/identity/context";
import { getEventForManager, getSettings, getTheme } from "@/modules/events/service";
import { EventInfoForm, SettingsForm, ThemeForm } from "@/modules/events/ui/EventForms";

export const metadata: Metadata = { title: "Etkinlik ayarları — BAUNTEK Game Jam" };

export default async function EventSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { actor } = await requireUser();
  // Yönetim yetkisi yoksa 404 (var olmayanla ayırt edilemez).
  const e = await getEventForManager(actor, slug).catch(() => notFound());
  const [settings, theme] = await Promise.all([getSettings(actor, e.id), getTheme(e.id)]);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href={`/panel/etkinlik/${e.slug}`} className="text-sm font-medium underline underline-offset-4">← {e.name}</Link>
      <div className="mb-8 mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-pixel text-3xl font-bold">Etkinlik ayarları</h1>
        <Link href={`/etkinlik/${e.slug}`} className="px-btn bg-surface px-4 py-2 text-sm">Sayfayı önizle ↗</Link>
      </div>

      <section className="px-card mb-8 p-6">
        <h2 className="mb-5 text-xl font-bold">Bilgiler ve tarihler</h2>
        <EventInfoForm v={{
          id: e.id, name: e.name, year: e.year, status: e.status, kind: e.kind ?? "", tagline: e.tagline ?? "",
          description: e.description ?? "", rules: e.rules ?? "",
          applicationDeadline: toLocalInput(e.applicationDeadline), startsAt: toLocalInput(e.startsAt), endsAt: toLocalInput(e.endsAt),
        }} />
      </section>

      <section className="px-card mb-8 p-6">
        <h2 className="mb-5 text-xl font-bold">Kontenjan ve eşikler</h2>
        <SettingsForm eventId={e.id} fields={settings} />
      </section>

      <section className="px-card p-6">
        <h2 className="mb-5 text-xl font-bold">Tema</h2>
        <ThemeForm eventId={e.id} v={theme} />
      </section>
    </main>
  );
}
