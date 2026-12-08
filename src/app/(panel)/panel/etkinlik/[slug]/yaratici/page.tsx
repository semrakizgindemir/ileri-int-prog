import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { getCreativeConfig, getMyCreativeInput, listCreativeCompletion } from "@/modules/creative/service";
import CreativeForm from "@/modules/creative/ui/CreativeForm";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yaratıcı girdiler — BAUNTEK Game Jam" };

export default async function EventCreativePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("event.panel.access", { eventId: event.id });
  const canSubmit = can(actor, "creative.submit", { eventId: event.id });
  const canManage = can(actor, "creative.manage", { eventId: event.id });
  // Rol izolasyonu: jüri ve eğitmen yaratıcı girdi sayfasına giremez (404).
  if (!canSubmit && !canManage) notFound();

  const [cfg, mine, completion, unreadCount] = await Promise.all([
    getCreativeConfig(event.id),
    canSubmit ? getMyCreativeInput(actor, event.id) : Promise.resolve(null),
    canManage ? listCreativeCompletion(actor, event.id) : Promise.resolve(null),
    countUnreadNotifications(actor),
  ]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="yaratici" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{canSubmit ? "Yaratıcı girdilerim" : "Yaratıcı girdi takibi"}</h1>

      {canSubmit && (
        <section className="px-card p-6">
          <p className="mb-4 text-sm text-muted">Girdilerin takım kurulana dek diğer katılımcılardan gizli tutulur. Yarışma başlangıcına kadar güncelleyebilirsin.</p>
          <CreativeForm eventId={event.id} conceptCount={cfg.conceptCount} colorCount={cfg.colorCount} initial={mine ?? null} />
        </section>
      )}

      {canManage && completion && (
        <section className="px-card p-6">
          <h2 className="mb-3 text-xl font-bold">Tamamlama durumu ({completion.filter((c) => c.submitted).length}/{completion.length})</h2>
          {completion.length === 0 ? (
            <p className="text-sm text-muted">Etkinlikte henüz katılımcı yok.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {completion.map((c) => (
                <li key={c.userId} className="flex justify-between border-b border-[var(--border)] py-1.5">
                  <span>{c.fullName}</span>
                  <span className={c.submitted ? "font-bold" : "text-red-700"}>{c.submitted ? "Gönderildi ✓" : "Eksik"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </EventShell>
  );
}
