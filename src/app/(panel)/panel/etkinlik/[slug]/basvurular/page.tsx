import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { CATEGORY_LABELS, STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { getFormOptions } from "@/modules/applications/service";
import { getEventBySlug, getSetting } from "@/modules/events/service";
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

  const [criteria, allItems, items, faculties, quotaProg, quotaDes, unreadCount] = await Promise.all([
    listCriteria(actor, event.id),
    listApplicationsForReview(actor, event.id),
    listApplicationsForReview(actor, event.id, {
      category: sp.category,
      status: sp.status,
      studentStatus: sp.studentStatus,
      facultyId: sp.facultyId,
      grade: sp.grade,
      q: sp.q,
    }),
    getFormOptions(),
    getSetting(event.id, "quota.programmer"),
    getSetting(event.id, "quota.designer"),
    countUnreadNotifications(actor),
  ]);

  // Seçim ön kontrol özeti (aktif başvurular üzerinden)
  const active = allItems.filter((a) => a.status !== "withdrawn");
  const pendingTranscript = active.filter((a) => a.studentStatus === "pending").length;
  const progCount = active.filter((a) => a.category === "programmer").length;
  const desCount = active.filter((a) => a.category === "designer").length;
  const gradeBuckets = [
    ["Hazırlık/1", active.filter((a) => a.grade <= 1).length],
    ["2. sınıf", active.filter((a) => a.grade === 2).length],
    ["3. sınıf", active.filter((a) => a.grade === 3).length],
    ["4. sınıf", active.filter((a) => a.grade === 4).length],
    ["Uzatmalı (5–6)", active.filter((a) => a.grade >= 5).length],
  ] as const;

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="basvurular" unreadCount={unreadCount}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-pixel text-3xl font-bold">Başvurular ve seçim ({items.length})</h1>
        <a href={`/api/events/${event.slug}/selection/export`} className="px-btn bg-surface px-4 py-2 text-sm">CSV indir</a>
      </div>

      {/* SEÇİM ÖN KONTROL & SINIF DAĞILIMI ÖZETİ */}
      <section className="px-card p-5 space-y-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Ön kontrol ve sınıf dağılımı</h2>
          {pendingTranscript > 0 && (
            <Link
              href={`/panel/etkinlik/${event.slug}/basvurular?studentStatus=pending`}
              className="border-2 border-[var(--border)] bg-surface-2 px-2.5 py-0.5 font-mono text-xs font-bold underline"
            >
              {pendingTranscript} transkript inceleme bekliyor →
            </Link>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3 font-mono text-xs">
          <div className="border border-[var(--border)] bg-surface-2 p-3">
            Programcı: <strong>{progCount}</strong> / Kontenjan {quotaProg}
          </div>
          <div className="border border-[var(--border)] bg-surface-2 p-3">
            Tasarımcı: <strong>{desCount}</strong> / Kontenjan {quotaDes}
          </div>
          <div className="border border-[var(--border)] bg-surface-2 p-3">
            Aktif / Toplam: <strong>{active.length}</strong> / {allItems.length}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 font-mono text-xs">
          {gradeBuckets.map(([label, n]) => (
            <span key={label} className="border border-[var(--border)] px-2 py-1">
              {label}: <strong>{n}</strong>
            </span>
          ))}
        </div>
      </section>

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Değerlendirme kriterleri</h2>
        <CriteriaManager eventId={event.id} criteria={criteria} />
      </section>

      <section className="px-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Aday listesi</h2>
          <AutoAssignButton eventId={event.id} />
        </div>

        <form method="get" className="grid gap-3 sm:grid-cols-6">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Ad, no veya e-posta" className="border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm sm:col-span-2" />
          <select name="category" defaultValue={sp.category ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Tüm kategoriler</option>
            <option value="programmer">Programcı</option>
            <option value="designer">Tasarımcı</option>
          </select>
          <select name="status" defaultValue={sp.status ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Tüm kararlar</option>
            <option value="submitted">Alındı</option>
            <option value="accepted">Asil</option>
            <option value="waitlisted">Yedek</option>
            <option value="rejected">Ret</option>
            <option value="withdrawn">Geri çekildi</option>
          </select>
          <select name="studentStatus" defaultValue={sp.studentStatus ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Öğrenci durumu</option>
            <option value="pending">İnceleme bekliyor</option>
            <option value="verified">Doğrulandı</option>
            <option value="rejected">Reddedildi</option>
          </select>
          <select name="grade" defaultValue={sp.grade ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Tüm sınıflar</option>
            <option value="0">Hazırlık</option>
            <option value="1">1. sınıf</option>
            <option value="2">2. sınıf</option>
            <option value="3">3. sınıf</option>
            <option value="4">4. sınıf</option>
            <option value="5">5. sınıf (Uzatmalı)</option>
            <option value="6">6. sınıf (Uzatmalı)</option>
          </select>
          <select name="facultyId" defaultValue={sp.facultyId ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm sm:col-span-4">
            <option value="">Tüm fakülteler</option>
            {faculties.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="px-btn flex-1 bg-surface px-3 py-1.5 text-sm">Filtrele</button>
            <Link href={`/panel/etkinlik/${event.slug}/basvurular`} className="px-btn bg-surface px-3 py-1.5 text-sm">Sıfırla</Link>
          </div>
        </form>

        {items.length === 0 ? (
          <p className="text-sm text-muted">Eşleşen başvuru yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="relative overflow-x-auto"><table className="w-full text-left text-sm">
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
            </table></div>
          </div>
        )}
      </section>
    </EventShell>
  );
}
