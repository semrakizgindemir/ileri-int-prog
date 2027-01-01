import { Handshake, ListTodo, Package, Pencil, Plus, Receipt, Utensils } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, Stat, Table, Tabs, dateTime, pickTab, paged } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import Modal from "@/components/ui/Modal";
import { getBudgetReport, getOperationsPlan, listOrganizers } from "@/modules/budget/service";
import {
  AddBudgetLineForm,
  AddInventoryForm,
  AddSponsorForm,
  AddMealForm,
  AddTaskForm,
  LoanForm,
  ReturnButton,
  TaskStatusForm,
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

export default async function EventBudgetPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("budget.manage", { eventId: event.id });
  const [report, plan, organizers] = await Promise.all([getBudgetReport(actor, event.id), getOperationsPlan(actor, event.id), listOrganizers(actor, event.id)]);

  const tab = pickTab(sp.sekme, ["giderler", "sponsorlar", "kalemler", "envanter", "gorevler", "ikram"]);
  const base = `/panel/etkinlik/${slug}/butce`;
  // Açık sekmenin listesi sayfalanır; kalanlar çizilmez.
  const expenses = paged(report.expenses, sp, base), sponsors = paged(report.sponsors, sp, base), lines = paged(report.lines, sp, base);
  const inventory = paged(report.inventory, sp, base), tasks = paged(plan.tasks, sp, base), meals = paged(plan.meals, sp, base);

  return (
    <>
      <PageHeader title="Bütçe ve sponsorlar" description="Sponsor katkıları, planlanan kalemler, giderler ve envanter." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Alınan nakdi sponsorluk" value={tl(report.sponsorIncomeKurus)} />
        <Stat label="Toplam gider" value={tl(report.totalExpenseKurus)} sub={`eğitmen ücretleri ${tl(report.payrollExpenseKurus)}`} />
        <Stat label="Net bakiye" value={tl(report.netKurus)} tone={report.netKurus < 0 ? "danger" : undefined} />
        <Stat label="Kişi başı maliyet" value={tl(report.costPerParticipantKurus)} sub={`${report.participantCount} katılımcı`} />
      </div>
      <Tabs label="Bütçe bölümleri" base={base} active={tab} items={[
        { key: "giderler", label: "Giderler", count: report.expenses.length }, { key: "sponsorlar", label: "Sponsorlar", count: report.sponsors.length },
        { key: "kalemler", label: "Bütçe kalemleri", count: report.lines.length }, { key: "envanter", label: "Envanter", count: report.inventory.length },
        { key: "gorevler", label: "Görevler", count: plan.tasks.length }, { key: "ikram", label: "İkram planı", count: plan.meals.length },
      ]} />

      {tab === "giderler" && (
        <Card title="Giderler" description="Gider kaydı silinmez, gerekçeyle iptal edilir." flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Gider</>} title="Gider kaydet"><RecordExpenseForm eventId={event.id} lines={report.lines} /></Modal>}>
          {report.expenses.length === 0 ? <Empty title="Henüz gider yok" icon={<Receipt aria-hidden />}>Yapılan harcamayı sağ üstteki düğmeyle kaydet.</Empty> : (
            <Table caption="Giderler">
              <thead><tr><th scope="col">Açıklama</th><th scope="col">Durum</th><th scope="col" className="num">Tutar</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
              <tbody>
                {expenses.rows.map((ex) => (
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
          {expenses.pager}
        </Card>
      )}

      {tab === "sponsorlar" && (
        <Card title="Sponsor katkıları" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Sponsor</>} title="Sponsor katkısı ekle"><AddSponsorForm eventId={event.id} /></Modal>}>
          {report.sponsors.length === 0 ? <Empty title="Henüz sponsor yok" icon={<Handshake aria-hidden />}>Nakdi ya da ayni katkıyı sağ üstteki düğmeyle ekle.</Empty> : (
            <Table caption="Sponsor katkıları">
              <thead><tr><th scope="col">Sponsor</th><th scope="col">Tür</th><th scope="col" className="num">Tutar</th><th scope="col">Durum</th></tr></thead>
              <tbody>
                {sponsors.rows.map((s) => (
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
          {sponsors.pager}
        </Card>
      )}

      {tab === "kalemler" && (
        <Card title="Bütçe kalemleri" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Kalem</>} title="Bütçe kalemi ekle"><AddBudgetLineForm eventId={event.id} /></Modal>}>
          {report.lines.length === 0 ? <Empty title="Henüz bütçe kalemi yok" icon={<ListTodo aria-hidden />}>Planlanan gelir ve giderleri kalem kalem ekle.</Empty> : (
            <Table caption="Planlanan bütçe kalemleri">
              <thead><tr><th scope="col">Kalem</th><th scope="col">Kategori</th><th scope="col">Tür</th><th scope="col" className="num">Planlanan</th></tr></thead>
              <tbody>
                {lines.rows.map((l) => <tr key={l.id}><td className="font-medium">{l.title}</td><td>{l.category}</td><td>{l.type === "income" ? "Gelir" : "Gider"}</td><td className="num font-medium">{tl(l.plannedKurus)}</td></tr>)}
              </tbody>
            </Table>
          )}
          {lines.pager}
        </Card>
      )}

      {tab === "envanter" && (
        <Card title="Envanter" description={`Toplam değer ${tl(report.inventoryValueKurus)}`} flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Malzeme</>} title="Malzeme ekle"><AddInventoryForm eventId={event.id} /></Modal>}>
          {report.inventory.length === 0 ? <Empty title="Envanter boş" icon={<Package aria-hidden />}>Etkinlikte kullanılacak malzemeyi sorumlusuyla ekle.</Empty> : (
            <Table caption="Envanter">
              <thead><tr><th scope="col">Malzeme</th><th scope="col">Sorumlu</th><th scope="col" className="num">Adet</th><th scope="col" className="num">Birim</th><th scope="col" className="num">Toplam</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
              <tbody>
                {inventory.rows.map((i) => (
                  <tr key={i.id}>
                    <td className="font-medium">{i.name}</td><td>{i.owner}</td><td className="num">{i.quantity}</td><td className="num">{tl(i.unitCostKurus)}</td><td className="num font-medium">{tl(i.quantity * i.unitCostKurus)}</td>
                    <td className="text-right"><Modal size="sm" className="btn btn-ghost btn-icon btn-sm" trigger={<Pencil aria-hidden />} triggerLabel={`${i.name} kaydını düzenle`} title={i.name}><UpdateInventoryForm eventId={event.id} itemId={i.id} quantity={i.quantity} owner={i.owner} /></Modal></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {inventory.pager}
        </Card>
      )}
      {tab === "envanter" && (
        <Card title="Takımlara teslim edilen ekipman" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Teslim</>} title="Ekipman teslim et"><LoanForm eventId={event.id} items={report.inventory} teams={plan.teams} /></Modal>}>
          {plan.loans.length === 0 ? <Empty title="Henüz teslim yok" icon={<Package aria-hidden />}>Takıma verilen ekipman, iade edilene kadar burada durur.</Empty> : (
            <ul className="divide-y divide-line">
              {plan.loans.map(({ loan, itemName, teamName }) => (
                <li key={loan.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span><span className="font-medium">{loan.quantity} × {itemName}</span> <span className="text-muted">{teamName} · {formatDateTR(loan.loanedAt, dateTime)}</span></span>
                  {loan.returnedAt ? <Badge tone="neutral">İade edildi</Badge> : <ReturnButton eventId={event.id} loanId={loan.id} label={`${itemName}, ${teamName}`} />}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "gorevler" && (
        <Card title="Organizatör görev dağılımı" flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Görev</>} title="Görev ekle"><AddTaskForm eventId={event.id} organizers={organizers} /></Modal>}>
          {plan.tasks.length === 0 ? <Empty title="Henüz görev yok" icon={<ListTodo aria-hidden />}>Hazırlık işlerini organizatörler arasında paylaştır.</Empty> : (
            <ul className="divide-y divide-line">
              {tasks.rows.map(({ task, assignee }) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span><span className="font-medium">{task.title}</span> <span className="text-muted">{assignee ?? "Atanmadı"}{task.dueAt ? ` · ${formatDateTR(task.dueAt, dateTime)}` : ""}</span></span>
                  <TaskStatusForm eventId={event.id} taskId={task.id} status={task.status} title={task.title} />
                </li>
              ))}
            </ul>
          )}
          {tasks.pager}
        </Card>
      )}

      {tab === "ikram" && (
        <Card title="İkram ve yemek planı" description="Maliyetler Giderler sekmesine kaydedilir." flush actions={<Modal className="btn btn-primary btn-sm" trigger={<><Plus aria-hidden />Öğün</>} title="Öğün ekle"><AddMealForm eventId={event.id} /></Modal>}>
          {plan.meals.length === 0 ? <Empty title="Henüz öğün planı yok" icon={<Utensils aria-hidden />}>Öğünü saati ve kişi sayısıyla ekle.</Empty> : (
            <Table caption="İkram planı">
              <thead><tr><th scope="col">Zaman</th><th scope="col">Öğün</th><th scope="col">Menü</th><th scope="col" className="num">Kişi</th></tr></thead>
              <tbody>
                {meals.rows.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{formatDateTR(m.servedAt, dateTime)}</td><td className="font-medium">{m.title}</td><td className="text-muted">{m.menu}</td><td className="num">{m.headcount}</td></tr>)}
              </tbody>
            </Table>
          )}
          {meals.pager}
        </Card>
      )}
    </>
  );
}
