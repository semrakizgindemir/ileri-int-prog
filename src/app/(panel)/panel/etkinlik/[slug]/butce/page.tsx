import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { getBudgetReport } from "@/modules/budget/service";
import {
  AddBudgetLineForm,
  AddInventoryForm,
  AddSponsorForm,
  RecordExpenseForm,
  UpdateInventoryForm,
  UpdateSponsorStatusForm,
  VoidExpenseForm,
} from "@/modules/budget/ui/BudgetForms";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sponsor, bütçe ve envanter — BAUNTEK Game Jam" };

const tl = (kurus: number) => `${(kurus / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;

export default async function EventBudgetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("budget.manage", { eventId: event.id });
  const [report, unreadCount] = await Promise.all([getBudgetReport(actor, event.id), countUnreadNotifications(actor)]);

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="butce" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">Sponsor, bütçe ve envanter</h1>

      {/* MALİYET KPI KARTLARI */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="px-card p-4">
          <div className="font-mono text-xs text-muted">Alınan nakdi sponsorluk</div>
          <div className="mt-1 font-pixel text-2xl font-bold">{tl(report.sponsorIncomeKurus)}</div>
        </div>
        <div className="px-card p-4">
          <div className="font-mono text-xs text-muted">Toplam gider (Doğrudan + Eğitmen)</div>
          <div className="mt-1 font-pixel text-2xl font-bold">{tl(report.totalExpenseKurus)}</div>
          <div className="mt-0.5 font-mono text-[11px] text-muted">
            Doğrudan: {tl(report.directExpenseKurus)} · Eğitmen: {tl(report.payrollExpenseKurus)}
          </div>
        </div>
        <div className="px-card p-4">
          <div className="font-mono text-xs text-muted">Net bakiye / Kişi başı maliyet</div>
          <div className={`mt-1 font-pixel text-2xl font-bold ${report.netKurus < 0 ? "text-red-700" : ""}`}>{tl(report.netKurus)}</div>
          <div className="mt-0.5 font-mono text-[11px] text-muted">
            {report.participantCount} katılımcı · {tl(report.costPerParticipantKurus)} / kişi
          </div>
        </div>
      </section>

      {/* SPONSOR KATKILARI */}
      <section className="px-card p-6 space-y-4 text-sm">
        <h2 className="text-xl font-bold">Sponsor katkıları ({report.sponsors.length})</h2>
        <AddSponsorForm eventId={event.id} />
        {report.sponsors.length > 0 && (
          <ul className="space-y-2 border-t border-[var(--border)] pt-3">
            {report.sponsors.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <div>
                  <strong>{s.sponsorName}</strong> ({s.kind === "cash" ? "Nakdi" : "Ayni"})
                  {s.description && <span className="ml-2 text-muted">— {s.description}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <UpdateSponsorStatusForm eventId={event.id} sponsorId={s.id} status={s.status} />
                  <span className="font-mono font-bold">{tl(s.amountKurus)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* BÜTÇE KALEMLERİ */}
      <section className="px-card p-6 space-y-4 text-sm">
        <h2 className="text-xl font-bold">Bütçe kalemleri ({report.lines.length})</h2>
        <AddBudgetLineForm eventId={event.id} />
        {report.lines.length > 0 && (
          <ul className="space-y-1.5 border-t border-[var(--border)] pt-3">
            {report.lines.map((l) => (
              <li key={l.id} className="flex justify-between border-b border-[var(--border)] py-1">
                <span><strong>{l.category}</strong> — {l.title} ({l.type === "income" ? "Gelir" : "Gider"})</span>
                <span className="font-mono">{tl(l.plannedKurus)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* GİDERLER (SİLİNMEZ, İPTAL EDİLİR) */}
      <section className="px-card p-6 space-y-4 text-sm">
        <h2 className="text-xl font-bold">Gerçekleşen giderler ({report.expenses.length})</h2>
        <RecordExpenseForm eventId={event.id} lines={report.lines} />
        {report.expenses.length > 0 && (
          <ul className="space-y-3 border-t border-[var(--border)] pt-3">
            {report.expenses.map((ex) => (
              <li key={ex.id} className={`border border-[var(--border)] p-3 space-y-2 ${ex.isVoid ? "opacity-60 line-through" : ""}`}>
                <div className="flex flex-wrap justify-between gap-2">
                  <span><strong>{ex.description}</strong></span>
                  <span className="font-mono font-bold">{tl(ex.amountKurus)}</span>
                </div>
                {ex.isVoid ? (
                  <p className="text-xs text-red-700 no-underline">İptal edildi: {ex.voidReason}</p>
                ) : (
                  <VoidExpenseForm eventId={event.id} expenseId={ex.id} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ENVANTER */}
      <section className="px-card p-6 space-y-4 text-sm">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="text-xl font-bold">Envanter ({report.inventory.length})</h2>
          <span className="font-mono text-xs text-muted">Toplam envanter değeri: {tl(report.inventoryValueKurus)}</span>
        </div>
        <AddInventoryForm eventId={event.id} />
        {report.inventory.length > 0 && (
          <ul className="space-y-2 border-t border-[var(--border)] pt-3">
            {report.inventory.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <div>
                  <strong>{i.name}</strong>{" "}
                  <span className="font-mono text-xs text-muted">({tl(i.unitCostKurus)} / adet)</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <UpdateInventoryForm eventId={event.id} itemId={i.id} quantity={i.quantity} owner={i.owner} />
                  <span className="font-mono font-bold">{tl(i.quantity * i.unitCostKurus)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </EventShell>
  );
}
