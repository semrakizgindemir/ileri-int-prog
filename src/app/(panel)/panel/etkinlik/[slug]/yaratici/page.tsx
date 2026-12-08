import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCreativeConfig, getMyCreativeInput, listCreativeCompletion } from "@/modules/creative/service";
import CreativeForm from "@/modules/creative/ui/CreativeForm";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yaratıcı girdiler — BAUNTEK Game Jam" };

export default async function EventCreativePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const canSubmit = can(actor, "creative.submit", { eventId: event.id });
  const canManage = can(actor, "creative.manage", { eventId: event.id });

  const [cfg, mine, completion] = await Promise.all([
    getCreativeConfig(event.id),
    canSubmit ? getMyCreativeInput(actor, event.id) : Promise.resolve(null),
    canManage ? listCreativeCompletion(actor, event.id) : Promise.resolve(null),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Yaratıcı girdiler</h1>

      {canSubmit && (
        <section className="px-card p-6">
          <p className="mb-4 text-sm text-muted">Girdilerin takım kurulana dek diğer katılımcılardan gizli tutulur.</p>
          <CreativeForm eventId={event.id} conceptCount={cfg.conceptCount} colorCount={cfg.colorCount} initial={mine ?? null} />
        </section>
      )}

      {canManage && completion && (
        <section className="px-card p-6">
          <h2 className="mb-3 text-xl font-bold">Tamamlama durumu ({completion.filter((c) => c.submitted).length}/{completion.length})</h2>
          <ul className="space-y-1.5 text-sm">
            {completion.map((c) => (
              <li key={c.userId} className="flex justify-between border-b border-[var(--border)] py-1">
                <span>{c.fullName}</span>
                <span className={c.submitted ? "font-bold" : "text-red-700"}>{c.submitted ? "Gönderildi" : "Eksik"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
