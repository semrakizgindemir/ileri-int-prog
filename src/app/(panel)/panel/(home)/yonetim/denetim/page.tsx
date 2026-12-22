import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHeader, Table } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { AUDIT_ACTION_LABELS, AUDIT_GROUPS } from "@/modules/audit/labels";
import { listAuditLogs } from "@/modules/audit/service";
import { listEventsForAdmin } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Denetim günlüğü — BAUNTEK Game Jam" };

const PAGE_SIZE = 50;

export default async function AuditAdminPage({ searchParams }: { searchParams: Promise<{ eventId?: string; action?: string; sayfa?: string }> }) {
  const sp = await searchParams;
  const { actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const page = Math.max(1, Number.parseInt(sp.sayfa ?? "1", 10) || 1);
  const [rows, events] = await Promise.all([
    listAuditLogs(actor, { eventId: sp.eventId || undefined, action: sp.action || undefined, limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE }),
    listEventsForAdmin(actor),
  ]);

  const logs = rows.slice(0, PAGE_SIZE); // fazladan bir satır yalnızca "sonraki sayfa var mı" sorusunu yanıtlar
  const pageHref = (n: number) => `/panel/yonetim/denetim?${new URLSearchParams({ ...(sp.action && { action: sp.action }), ...(sp.eventId && { eventId: sp.eventId }), sayfa: String(n) })}`;

  return (
    <>
      <PageHeader title="Denetim günlüğü" description="Kritik işlemlerin değiştirilemez kaydı. Parola ve kişisel veri içermez." />
      <Card flush>
        <form method="get" className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
          <select name="action" defaultValue={sp.action ?? ""} aria-label="İşlem türü" className="input input-sm">
            <option value="">Tüm işlemler</option>
            {AUDIT_GROUPS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select name="eventId" defaultValue={sp.eventId ?? ""} aria-label="Etkinlik" className="input input-sm">
            <option value="">Tüm etkinlikler</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.year})</option>)}
          </select>
          <button type="submit" className="btn btn-sm"><Search aria-hidden />Filtrele</button>
          {(sp.action || sp.eventId) && <Link href="/panel/yonetim/denetim" className="btn btn-ghost btn-sm">Temizle</Link>}
        </form>
        {logs.length === 0 ? <Empty title="Eşleşen kayıt yok">Filtreyi değiştirmeyi dene.</Empty> : (
          <Table caption="Denetim kayıtları">
            <thead><tr><th scope="col">Zaman</th><th scope="col">İşlem</th><th scope="col">Yapan</th><th scope="col">Etkinlik</th><th scope="col">Ayrıntı</th></tr></thead>
            <tbody>
              {logs.map(({ log, actorName, actorEmail, eventName }) => (
                <tr key={log.id}>
                  <td className="whitespace-nowrap text-muted">{formatDateTR(log.at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                  <td><div className="font-medium">{AUDIT_ACTION_LABELS[log.action] ?? log.action}</div><div className="hint">{log.action}</div></td>
                  <td>{actorName ? <><div>{actorName}</div><div className="hint">{actorEmail}</div></> : <span className="text-muted">Sistem</span>}</td>
                  <td>{eventName ?? <span className="text-muted">—</span>}</td>
                  <td>
                    {Object.keys(log.metadata ?? {}).length > 0 ? (
                      <dl className="space-y-0.5 text-xs">
                        {Object.entries(log.metadata ?? {}).map(([k, v]) => (
                          <div key={k} className="flex gap-1.5"><dt className="text-muted">{k}:</dt><dd className="max-w-xs break-all">{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd></div>
                        ))}
                      </dl>
                    ) : <span className="text-muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {(page > 1 || rows.length > PAGE_SIZE) && (
          <nav aria-label="Sayfalar" className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
            {page > 1 ? <Link href={pageHref(page - 1)} className="btn btn-sm">Önceki</Link> : <span />}
            <span className="hint">Sayfa {page}</span>
            {rows.length > PAGE_SIZE ? <Link href={pageHref(page + 1)} className="btn btn-sm">Sonraki</Link> : <span />}
          </nav>
        )}
      </Card>
    </>
  );
}
