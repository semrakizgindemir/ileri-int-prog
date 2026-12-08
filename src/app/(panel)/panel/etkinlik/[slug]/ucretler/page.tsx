import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventShell } from "@/components/panel/EventShell";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { countUnreadNotifications } from "@/modules/notifications/announcements";
import { listAllPayroll, listMyPayroll } from "@/modules/payroll/service";
import { PayrollRowActions, SetRateForm, UpsertPayrollForm } from "@/modules/payroll/ui/PayrollForms";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ücretler ve hakediş — BAUNTEK Game Jam" };

export default async function EventPayrollPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("payroll.view_own", { eventId: event.id });
  const isManager = can(actor, "payroll.manage", { eventId: event.id });

  const [allData, myItems, sessions, members, unreadCount] = await Promise.all([
    isManager ? listAllPayroll(actor, event.id) : Promise.resolve(null),
    isManager ? Promise.resolve([]) : listMyPayroll(actor, event.id),
    isManager ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);

  const items = isManager && allData ? allData.items : myItems;
  const instructors = members.filter((m) => m.role === "instructor" || m.role === "assistant_instructor");

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="ucretler" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{isManager ? "Eğitmen ücretleri ve hakediş" : "Hakedişlerim"}</h1>

      {isManager && allData && (
        <>
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="px-card p-4">
              <div className="font-mono text-xs text-muted">Toplam eğitmen maliyeti</div>
              <div className="mt-1 font-pixel text-2xl font-bold">{allData.totalCost.toFixed(2)} TL</div>
            </div>
            <div className="px-card p-4">
              <div className="font-mono text-xs text-muted">Ödenen tutar</div>
              <div className="mt-1 font-pixel text-2xl font-bold">{allData.totalPaid.toFixed(2)} TL</div>
            </div>
          </section>

          <section className="px-card p-6 space-y-3">
            <h2 className="text-xl font-bold">Kişiye özel saatlik tarife</h2>
            <SetRateForm eventId={event.id} instructors={instructors} />
          </section>

          <section className="px-card p-6 space-y-3">
            <h2 className="text-xl font-bold">Hakediş oluştur / güncelle</h2>
            <UpsertPayrollForm eventId={event.id} sessions={sessions} instructors={instructors} />
          </section>
        </>
      )}

      <section className="px-card p-6">
        <h2 className="mb-4 text-xl font-bold">Kayıtlar ({items.length})</h2>
        {items.length === 0 ? (
          <p className="text-sm text-muted">Henüz hakediş kaydı yok.</p>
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
    </EventShell>
  );
}
