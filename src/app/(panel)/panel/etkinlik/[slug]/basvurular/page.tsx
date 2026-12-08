import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { CATEGORY_LABELS, STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listApplicationsForReview, listCriteria } from "@/modules/selection/service";
import { AutoAssignButton, CriteriaManager } from "@/modules/selection/ui/SelectionControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Başvurular ve seçim — BAUNTEK Game Jam" };

export default async function EventApplicationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("application.review", { eventId: event.id });

  const [criteria, items, unreadCount] = await Promise.all([
    listCriteria(actor, event.id),
    listApplicationsForReview(actor, event.id, {
      category: sp.category,
      status: sp.status,
      studentStatus: sp.studentStatus,
      q: sp.q,
    }),
    countUnreadNotifications(actor),
  ]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="basvurular" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-pixel text-3xl font-bold">Başvurular ve seçim ({items.length})</h1>
        <a href={`/api/events/${event.slug}/selection/export`} className="px-btn bg-surface px-4 py-2 text-sm">CSV indir</a>
      </div>

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Değerlendirme kriterleri</h2>
        <CriteriaManager eventId={event.id} criteria={criteria} />
      </section>

      <section className="px-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Aday listesi</h2>
          <AutoAssignButton eventId={event.id} />
        </div>

        <form method="get" className="grid gap-3 sm:grid-cols-5">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Ad, no veya e-posta" className="border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm sm:col-span-2" />
          <select name="category" defaultValue={sp.category ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Tüm kategoriler</option>
            <option value="programmer">Programcı</option>
            <option value="designer">Tasarımcı</option>
          </select>
          <select name="status" defaultValue={sp.status ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Tüm durumlar</option>
            <option value="submitted">Alındı</option>
            <option value="accepted">Asil</option>
            <option value="waitlisted">Yedek</option>
            <option value="rejected">Ret</option>
          </select>
          <button type="submit" className="px-btn bg-surface px-3 py-1.5 text-sm">Filtrele</button>
        </form>

        {items.length === 0 ? (
          <p className="text-sm text-muted">Eşleşen başvuru yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-2 pr-3">Aday</th>
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3">Sınıf / GNO</th>
                  <th className="py-2 pr-3">Öğrenci</th>
                  <th className="py-2 pr-3">Puan</th>
                  <th className="py-2 pr-3">Karar</th>
                  <th className="py-2">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-3">
                      <div className="font-bold">{a.fullName}</div>
                      <div className="font-mono text-xs text-muted">{a.studentNo} · {a.departmentName}</div>
                      {a.hasPreviousRejection && <span className="text-xs font-bold text-accent">Önceki ret önceliği</span>}
                    </td>
                    <td className="py-2 pr-3">{CATEGORY_LABELS[a.category as keyof typeof CATEGORY_LABELS] ?? a.category}</td>
                    <td className="py-2 pr-3 font-mono">{a.grade}. sınıf · {a.gpa}</td>
                    <td className="py-2 pr-3">{STUDENT_STATUS_LABELS[a.studentStatus] ?? a.studentStatus}</td>
                    <td className="py-2 pr-3 font-mono font-bold">{a.score.finalScore.toFixed(1)}</td>
                    <td className="py-2 pr-3">
                      {STATUS_LABELS[a.status] ?? a.status}
                      {a.decision?.rankOrder ? ` #${a.decision.rankOrder}` : ""}
                      {a.decision?.isManual ? " (M)" : ""}
                    </td>
                    <td className="py-2">
                      <Link href={`/panel/etkinlik/${event.slug}/basvurular/${a.id}`} className="underline underline-offset-4">İncele</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </EventShell>
  );
}
