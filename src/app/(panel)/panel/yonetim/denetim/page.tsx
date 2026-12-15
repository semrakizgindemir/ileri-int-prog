import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { listAuditLogs } from "@/modules/audit/service";
import { listEventsForAdmin } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Denetim günlüğü — BAUNTEK Game Jam" };

export default async function AuditAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string; action?: string }>;
}) {
  const sp = await searchParams;
  const { user, actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const [logs, events, unreadCount] = await Promise.all([
    listAuditLogs(actor, { eventId: sp.eventId || undefined, action: sp.action || undefined, limit: 150 }),
    listEventsForAdmin(actor),
    countUnreadNotifications(actor),
  ]);

  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel="Sistem Yönetimi" unreadCount={unreadCount} />
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-pixel text-3xl font-bold">Denetim günlüğü ({logs.length})</h1>
          <span className="font-mono text-xs text-muted">Değiştirilemez kayıtlar · Parola/jeton/kişisel veri içermez</span>
        </div>

        <form method="get" className="px-card grid gap-3 p-4 sm:grid-cols-4">
          <input name="action" defaultValue={sp.action ?? ""} placeholder="İşlem (örn. auth., selection., payroll.)" className="border-2 border-[var(--border)] bg-surface px-3 py-1.5 text-sm sm:col-span-2" />
          <select name="eventId" defaultValue={sp.eventId ?? ""} className="border-2 border-[var(--border)] bg-surface px-2 py-1.5 text-sm">
            <option value="">Tüm etkinlikler</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.name} ({e.year})</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button type="submit" className="px-btn flex-1 bg-surface px-3 py-1.5 text-sm">Filtrele</button>
            <Link href="/panel/yonetim/denetim" className="px-btn bg-surface px-3 py-1.5 text-sm">Sıfırla</Link>
          </div>
        </form>

        <section className="px-card overflow-x-auto p-6">
          {logs.length === 0 ? (
            <p className="text-sm text-muted">Eşleşen denetim kaydı yok.</p>
          ) : (
            <div className="relative overflow-x-auto"><table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-2 pr-3">Zaman</th>
                  <th className="py-2 pr-3">İşlem</th>
                  <th className="py-2 pr-3">Yapan</th>
                  <th className="py-2 pr-3">Etkinlik</th>
                  <th className="py-2 pr-3">Kaynak</th>
                  <th className="py-2">Ayrıntı</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(({ log, actorName, actorEmail, eventName }) => (
                  <tr key={log.id} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-3 font-mono whitespace-nowrap">
                      {formatDateTR(log.at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </td>
                    <td className="py-2 pr-3 font-mono font-bold">{log.action}</td>
                    <td className="py-2 pr-3">{actorName ? `${actorName} (${actorEmail})` : "Sistem"}</td>
                    <td className="py-2 pr-3">{eventName ?? "—"}</td>
                    <td className="py-2 pr-3 font-mono">{log.resourceType}</td>
                    <td className="py-2 font-mono text-muted">
                      {Object.keys(log.metadata ?? {}).length > 0 ? JSON.stringify(log.metadata) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      </main>
    </div>
  );
}
