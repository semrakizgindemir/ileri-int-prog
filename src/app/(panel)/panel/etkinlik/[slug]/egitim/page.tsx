import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTR } from "@/lib/datetime";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listTrainingSessions } from "@/modules/training/service";
import { CreateSessionForm, QuickSessionForms } from "@/modules/training/ui/TrainingForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Eğitim kampı — BAUNTEK Game Jam" };

export default async function EventTrainingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const sessions = await listTrainingSessions(actor, event.id);
  const canManage = can(actor, "training.manage", { eventId: event.id });
  const canTeach = can(actor, "training.teach", { eventId: event.id });

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">Eğitim kampı ({sessions.length})</h1>

      {canManage && (
        <section className="px-card p-6">
          <h2 className="mb-4 text-xl font-bold">Yeni eğitim oturumu</h2>
          <CreateSessionForm eventId={event.id} />
        </section>
      )}

      <section className="space-y-4">
        {sessions.length === 0 ? (
          <p className="px-card p-6 text-muted">Henüz eğitim oturumu eklenmemiş.</p>
        ) : (
          sessions.map((s) => (
            <article key={s.id} className="px-card p-5 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold">{s.title}</h3>
                <span className="font-mono text-xs text-muted">
                  {formatDateTR(s.startsAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {s.plannedMinutes} dk
                </span>
              </div>
              {s.location && <p className="mt-1 text-muted">Konum: {s.location}</p>}
              {s.description && <p className="mt-2">{s.description}</p>}
              {s.instructors.length > 0 && (
                <p className="mt-2 text-xs text-muted">Eğitmenler: {s.instructors.map((i) => i.fullName).join(", ")}</p>
              )}
              <QuickSessionForms eventId={event.id} sessionId={s.id} canTeach={canTeach} />
            </article>
          ))
        )}
      </section>
    </main>
  );
}
