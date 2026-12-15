import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listEmailOutbox } from "@/modules/notifications/service";
import { RetryOutboxButton, RunOutboxNowButton } from "@/modules/notifications/ui/OutboxControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "E-posta kuyruğu — BAUNTEK Game Jam" };

const ST_TR: Record<string, string> = { pending: "Bekliyor", sending: "Gönderiliyor", sent: "Gönderildi", failed: "Hatalı" };

export default async function EmailOutboxAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const sp = await searchParams;
  const { user, actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const [data, unreadCount] = await Promise.all([
    listEmailOutbox(actor, { status: sp.status }),
    countUnreadNotifications(actor),
  ]);

  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel="Sistem Yönetimi" unreadCount={unreadCount} />
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-pixel text-3xl font-bold">E-posta kuyruğu (Outbox)</h1>
          <RunOutboxNowButton />
        </div>

        <section className="grid gap-3 sm:grid-cols-3">
          <Link href="/panel/yonetim/eposta?status=pending" className="px-card px-card-hover p-4">
            <div className="font-mono text-xs text-muted">Bekleyen</div>
            <div className="mt-1 font-pixel text-3xl font-bold">{data.summary.pending}</div>
          </Link>
          <Link href="/panel/yonetim/eposta?status=sent" className="px-card px-card-hover p-4">
            <div className="font-mono text-xs text-muted">Gönderilen</div>
            <div className="mt-1 font-pixel text-3xl font-bold">{data.summary.sent}</div>
          </Link>
          <Link href="/panel/yonetim/eposta?status=failed" className="px-card px-card-hover p-4">
            <div className="font-mono text-xs text-muted">Hatalı</div>
            <div className="mt-1 font-pixel text-3xl font-bold text-danger">{data.summary.failed}</div>
          </Link>
        </section>

        <div className="flex flex-wrap gap-2 text-xs">
          {[["", "Tümü"], ["pending", "Bekleyen"], ["sent", "Gönderilen"], ["failed", "Hatalı"]].map(([val, lbl]) => (
            <Link
              key={val}
              href={val ? `/panel/yonetim/eposta?status=${val}` : "/panel/yonetim/eposta"}
              className={`px-btn px-3 py-1 ${sp.status === val || (!sp.status && val === "") ? "bg-accent text-on-accent" : "bg-surface"}`}
            >
              {lbl}
            </Link>
          ))}
        </div>

        <section className="px-card overflow-x-auto p-6">
          {data.items.length === 0 ? (
            <p className="text-sm text-muted">Bu filtrede e-posta kaydı yok.</p>
          ) : (
            <div className="relative overflow-x-auto"><table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[var(--border)]">
                  <th className="py-2 pr-3">Oluşturulma</th>
                  <th className="py-2 pr-3">Alıcı</th>
                  <th className="py-2 pr-3">Şablon</th>
                  <th className="py-2 pr-3">Durum</th>
                  <th className="py-2 pr-3">Deneme</th>
                  <th className="py-2 pr-3">Son hata</th>
                  <th className="py-2 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((m) => (
                  <tr key={m.id} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-3 font-mono whitespace-nowrap">
                      {formatDateTR(m.createdAt, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2 pr-3 font-mono">{m.toEmail}</td>
                    <td className="py-2 pr-3 font-mono">{m.template}</td>
                    <td className={`py-2 pr-3 font-bold ${m.status === "failed" ? "text-danger" : ""}`}>{ST_TR[m.status] ?? m.status}</td>
                    <td className="py-2 pr-3 font-mono">{m.attempts}</td>
                    <td className="py-2 pr-3 text-muted">{m.lastError ?? "—"}</td>
                    <td className="py-2 text-right">
                      {m.status === "failed" && <RetryOutboxButton outboxId={m.id} />}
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
