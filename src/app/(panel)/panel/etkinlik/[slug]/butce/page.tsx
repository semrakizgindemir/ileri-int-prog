import { Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, Stat, Table, Tabs, pickTab } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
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
import { formatTL } from "@/lib/money";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sponsor, bütçe ve envanter — BAUNTEK Game Jam" };

const tl = (kurus: number) => formatTL(kurus / 100);

export default async function EventBudgetPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sekme?: string }> }) {
  const { slug } = await params;
  const { sekme } = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("budget.manage", { eventId: event.id });
  const report = await getBudgetReport(actor, event.id);

  const tab = pickTab(sekme, ["giderler", "sponsorlar", "kalemler", "envanter"]);

  return (
    <>
      <PageHeader title="Bütçe ve sponsorlar" description="Sponsor katkıları, planlanan kalemler, giderler ve envanter." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Alınan nakdi sponsorluk" value={tl(report.sponsorIncomeKurus)} />
        <Stat label="Toplam gider" value={tl(report.totalExpenseKurus)} sub={`eğitmen ücretleri ${tl(report.payrollExpenseKurus)}`} />
        <Stat label="Net bakiye" value={tl(report.netKurus)} tone={report.netKurus < 0 ? "danger" : undefined} />
        <Stat label="Kişi başı maliyet" value={tl(report.costPerParticipantKurus)} sub={`${report.participantCount} katılımcı`} />
      </div>
      <Tabs label="Bütçe bölümleri" base={`/panel/etkinlik/${event.slug}/butce`} active={tab} items={[
        { key: "giderler", label: "Giderler", count: report.expenses.length }, { key: "sponsorlar", label: "Sponsorlar", count: report.sponsors.length },
        { key: "kalemler", label: "Bütçe kalemleri", count: report.lines.length }, { key: "envanter", label: "Envanter", count: report.inventory.length },
      ]} />

      {tab === "giderler" && (
        <Card title="Giderler" description="Gider kaydı silinmez, gerekçeyle iptal edilir." flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Gider</>} title="Gider kaydet"><RecordExpenseForm eventId={event.id} lines={report.lines} /></Modal>}>
          {report.expenses.length === 0 ? <Empty title="Henüz gider yok" /> : (
            <Table caption="Giderler">
              <thead><tr><th scope="col">Açıklama</th><th scope="col">Durum</th><th scope="col" className="num">Tutar</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
              <tbody>
                {report.expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className={ex.isVoid ? "text-muted" : "font-medium"}>{ex.description}{ex.isVoid && <div className="hint">Gerekçe: {ex.voidReason}</div>}</td>
                    <td><Badge tone={ex.isVoid ? "neutral" : "ok"}>{ex.isVoid ? "İptal" : "Geçerli"}</Badge></td>
                    <td className={`num ${ex.isVoid ? "text-muted line-through" : "font-medium"}`}>{tl(ex.amountKurus)}</td>
                    <td className="text-right">{!ex.isVoid && <Modal size="sm" className="btn btn-ghost btn-sm" trigger="İptal et" triggerLabel={`${ex.description}: iptal et`} title="Gideri iptal et" description={`${ex.description}, ${tl(ex.amountKurus)}`}><VoidExpenseForm eventId={event.id} expenseId={ex.id} /></Modal>}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === "sponsorlar" && (
        <Card title="Sponsor katkıları" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Sponsor</>} title="Sponsor katkısı ekle"><AddSponsorForm eventId={event.id} /></Modal>}>
          {report.sponsors.length === 0 ? <Empty title="Henüz sponsor yok" /> : (
            <Table caption="Sponsor katkıları">
              <thead><tr><th scope="col">Sponsor</th><th scope="col">Tür</th><th scope="col" className="num">Tutar</th><th scope="col">Durum</th></tr></thead>
              <tbody>
                {report.sponsors.map((s) => (
                  <tr key={s.id}>
                    <td><div className="font-medium">{s.sponsorName}</div>{s.description && <div className="hint">{s.description}</div>}</td>
                    <td>{s.kind === "cash" ? "Nakdi" : "Ayni"}</td>
                    <td className="num font-medium">{tl(s.amountKurus)}</td>
                    <td><UpdateSponsorStatusForm eventId={event.id} sponsorId={s.id} status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === "kalemler" && (
        <Card title="Bütçe kalemleri" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Kalem</>} title="Bütçe kalemi ekle"><AddBudgetLineForm eventId={event.id} /></Modal>}>
          {report.lines.length === 0 ? <Empty title="Henüz bütçe kalemi yok" /> : (
            <Table caption="Planlanan bütçe kalemleri">
              <thead><tr><th scope="col">Kalem</th><th scope="col">Kategori</th><th scope="col">Tür</th><th scope="col" className="num">Planlanan</th></tr></thead>
              <tbody>
                {report.lines.map((l) => <tr key={l.id}><td className="font-medium">{l.title}</td><td>{l.category}</td><td>{l.type === "income" ? "Gelir" : "Gider"}</td><td className="num font-medium">{tl(l.plannedKurus)}</td></tr>)}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === "envanter" && (
        <Card title="Envanter" description={`Toplam değer ${tl(report.inventoryValueKurus)}`} flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Malzeme</>} title="Malzeme ekle"><AddInventoryForm eventId={event.id} /></Modal>}>
          {report.inventory.length === 0 ? <Empty title="Envanter boş" /> : (
            <Table caption="Envanter">
              <thead><tr><th scope="col">Malzeme</th><th scope="col">Sorumlu</th><th scope="col" className="num">Adet</th><th scope="col" className="num">Birim</th><th scope="col" className="num">Toplam</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
              <tbody>
                {report.inventory.map((i) => (
                  <tr key={i.id}>
                    <td className="font-medium">{i.name}</td><td>{i.owner}</td><td className="num">{i.quantity}</td><td className="num">{tl(i.unitCostKurus)}</td><td className="num font-medium">{tl(i.quantity * i.unitCostKurus)}</td>
                    <td className="text-right"><Modal size="sm" className="btn btn-ghost btn-icon btn-sm" trigger={<Pencil aria-hidden />} triggerLabel={`${i.name} kaydını düzenle`} title={i.name}><UpdateInventoryForm eventId={event.id} itemId={i.id} quantity={i.quantity} owner={i.owner} /></Modal></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}
    </>
  );
}
