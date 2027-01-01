import { Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, Stat, Table, type Tone, paged } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import { formatTL } from "@/lib/money";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { listAllPayroll, listMyPayroll } from "@/modules/payroll/service";
import { PayrollRowActions, SetRateForm, UpsertPayrollForm } from "@/modules/payroll/ui/PayrollForms";
import { listTrainingSessions } from "@/modules/training/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ücretler ve hakediş — BAUNTEK Game Jam" };

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Onay bekliyor", tone: "warn" }, approved: { label: "Onaylandı", tone: "info" }, paid: { label: "Ödendi", tone: "ok" },
};

export default async function EventPayrollPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("payroll.view_own", { eventId: event.id });
  const isManager = can(actor, "payroll.manage", { eventId: event.id });

  const [allData, myItems, sessions, members] = await Promise.all([
    isManager ? listAllPayroll(actor, event.id) : Promise.resolve(null),
    isManager ? Promise.resolve([]) : listMyPayroll(actor, event.id),
    isManager ? listTrainingSessions(actor, event.id) : Promise.resolve([]),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
  ]);

  const items = isManager && allData ? allData.items : myItems;
  const { rows, pager } = paged(items, sp, `/panel/etkinlik/${slug}/ucretler`);
  const instructors = members.filter((m) => m.role === "instructor" || m.role === "assistant_instructor");

  return (
    <>
      <PageHeader
        title={isManager ? "Eğitmen ücretleri" : "Hakedişlerim"}
        description={isManager ? "Hakediş, gerçekleşen süre ve kişinin saatlik tarifesinden hesaplanır." : "Verdiğin oturumların süre ve ücret kayıtları."}
        actions={isManager && (
          <>
            <Modal size="sm" trigger="Saatlik tarife" title="Saatlik tarife" description="Kişiye özel ücret. Yeni hakedişlerde kullanılır."><SetRateForm eventId={event.id} instructors={instructors} /></Modal>
            <Modal className="btn btn-primary" trigger={<><Plus aria-hidden />Hakediş</>} title="Hakediş hesapla" description="Aynı oturum ve eğitmen için onaylanmamış kayıt güncellenir."><UpsertPayrollForm eventId={event.id} sessions={sessions} instructors={instructors} /></Modal>
          </>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={isManager ? "Toplam eğitmen maliyeti" : "Toplam hakediş"} value={formatTL(allData?.totalCost ?? items.reduce((s, x) => s + x.netAmount, 0))} />
        <Stat label="Ödenen" value={formatTL(allData?.totalPaid ?? items.filter((x) => x.entry.status === "paid").reduce((s, x) => s + x.netAmount, 0))} />
        <Stat label="Onay bekleyen kayıt" value={items.filter((x) => x.entry.status === "pending").length} />
      </div>
      <Card title="Kayıtlar" flush>
        {items.length === 0 ? <Empty title="Henüz hakediş kaydı yok" icon={<Wallet aria-hidden />}>{isManager ? "Önce saatlik tarifeyi gir, sonra yapılan oturum için hakediş hesapla." : "Organizatör bir oturumun için hakediş hesapladığında burada görünür."}</Empty> : (
          <Table caption="Hakediş kayıtları">
            <thead>
              <tr><th scope="col">{isManager ? "Eğitmen" : "Oturum"}</th><th scope="col" className="num">Süre</th><th scope="col" className="num">Tarife</th><th scope="col" className="num">Net tutar</th><th scope="col">Durum</th>{isManager && <th scope="col"><span className="sr-only">İşlem</span></th>}</tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.entry.id}>
                  <td>
                    <div className="font-medium">{isManager ? item.fullName : item.sessionTitle}</div>
                    {isManager && <div className="hint">{item.sessionTitle}</div>}
                    {item.adjustments.map((a) => <div key={a.id} className="hint">Düzeltme {a.deltaMinutes > 0 ? `+${a.deltaMinutes}` : a.deltaMinutes} dk ({formatTL(a.deltaAmount)}): {a.reason}</div>)}
                  </td>
                  <td className="num">{item.entry.actualMinutes} dk<div className="hint">plan {item.entry.plannedMinutes}</div></td>
                  <td className="num">{formatTL(item.entry.hourlyRate)}/sa</td>
                  <td className="num"><span className="font-medium">{formatTL(item.netAmount)}</span>{item.adjustments.length > 0 && <div className="hint">brüt {formatTL(item.entry.grossAmount)}</div>}</td>
                  <td><Badge tone={STATUS[item.entry.status]?.tone}>{STATUS[item.entry.status]?.label ?? item.entry.status}</Badge></td>
                  {isManager && <td><PayrollRowActions eventId={event.id} entryId={item.entry.id} status={item.entry.status} /></td>}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {pager}
      </Card>
    </>
  );
}
