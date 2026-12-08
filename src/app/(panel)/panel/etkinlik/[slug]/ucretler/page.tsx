import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listAllPayroll, listMyPayroll } from "@/modules/payroll/service";
import { PayrollRowActions, UpsertPayrollForm } from "@/modules/payroll/ui/PayrollForms";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ücretler ve hakediş — BAUNTEK Game Jam" };

export default async function EventPayrollPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("payroll.view_own", { eventId: event.id });
  const isManager = can(actor, "payroll.manage", { eventId: event.id });

  const [allData, myItems, sessions] = await Promise.all([
    isManager ? listAllPayroll(actor, event.id) : Promise.resolve(null),
    isManager ? Promise.resolve([]) : listMyPayroll(actor, event.id),
    isManager ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
  ]);

  const items = isManager && allData ? allData.items : myItems;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 space-y-6">
      <Link href={`/panel/etkinlik/${event.slug}`} className="text-sm font-medium underline underline-offset-4">← {event.name}</Link>
      <h1 className="font-pixel text-3xl font-bold">{isManager ? "Eğitmen ücretleri ve hakediş" : "Hakedişlerim"}</h1>

      {isManager && allData && (
        <>
          <p className="px-card p-4 font-mono text-sm">
            Toplam maliyet: <strong>{allData.totalCost.toFixed(2)} TL</strong> · Ödenen: <strong>{allData.totalPaid.toFixed(2)} TL</strong>
          </p>
          <section className="px-card p-6">
            <h2 className="mb-3 text-xl font-bold">Hakediş oluştur / güncelle</h2>
            <UpsertPayrollForm eventId={event.id} sessions={sessions} />
          </section>
        </>
      )}

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Kayıtlar ({items.length})</h2>
        {items.length === 0 ? (
          <p className="text-sm text-muted">Hakediş kaydı yok.</p>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div key={item.entry.id} className="border-2 border-[var(--border)] p-4 text-sm space-y-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <strong>{item.fullName}</strong> · {item.sessionTitle}
                    <div className="font-mono text-xs text-muted">
                      Plan: {item.entry.plannedMinutes} dk · Gerçekleşen: {item.entry.actualMinutes} dk · Tarife: {item.entry.hourlyRate} TL/sa
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div>Brüt: {item.entry.grossAmount} TL</div>
                    <div className="font-bold">Net: {item.netAmount.toFixed(2)} TL ({item.entry.status})</div>
                  </div>
                </div>
                {item.adjustments.length > 0 && (
                  <ul className="border-t border-[var(--border)] pt-2 text-xs text-muted space-y-1">
                    {item.adjustments.map((a) => (
                      <li key={a.id}>Düzeltme: {a.deltaMinutes > 0 ? `+${a.deltaMinutes}` : a.deltaMinutes} dk ({a.deltaAmount} TL) — {a.reason}</li>
                    ))}
                  </ul>
                )}
                {isManager && <PayrollRowActions eventId={event.id} entryId={item.entry.id} status={item.entry.status} />}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
