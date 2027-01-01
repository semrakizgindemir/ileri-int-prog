import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Empty, PageHeader, Pager, Table, dateTime, type Tone } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { pageNumber } from "@/lib/paginate";
import { requireCan } from "@/modules/identity/context";
import { listEmailOutbox } from "@/modules/notifications/service";
import { resetTemplateAction } from "@/modules/notifications/actions";
import { listTemplates } from "@/modules/notifications/template-service";
import { EmailTemplateForm } from "@/modules/notifications/ui/NotificationForms";
import ActionForm from "@/components/ui/ActionForm";
import ConfirmButton from "@/components/ui/ConfirmButton";
import Modal from "@/components/ui/Modal";
import { RetryOutboxButton, RunOutboxNowButton } from "@/modules/notifications/ui/OutboxControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "E-posta kuyruğu — BAUNTEK Game Jam" };

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Bekliyor", tone: "warn" }, sending: { label: "Gönderiliyor", tone: "info" },
  sent: { label: "Gönderildi", tone: "ok" }, failed: { label: "Hatalı", tone: "danger" },
};

const TEMPLATE: Record<string, string> = {
  activation: "Hesap etkinleştirme", password_reset: "Parola sıfırlama", application_received: "Başvuru alındı",
  admission_offer: "Katılım daveti", announcement: "Duyuru", reminder: "Hatırlatma", certificate_revoked: "Sertifika iptali",
};

export default async function EmailOutboxAdminPage({ searchParams }: { searchParams: Promise<{ status?: string; sayfa?: string }> }) {
  const sp = await searchParams;
  const { actor } = await requireCan("user.manage"); // sistem yöneticisi değilse 404
  const [data, templates] = await Promise.all([listEmailOutbox(actor, { status: sp.status, page: pageNumber(sp.sayfa) }), listTemplates(actor)]);
  const { pending, sent, failed } = data.summary;
  const base = "/panel/yonetim/eposta";
  const filters: Array<[string, string, number | undefined]> = [["", "Tümü", undefined], ["pending", "Bekleyen", pending], ["sent", "Gönderilen", sent], ["failed", "Hatalı", failed]];

  return (
    <>
      <PageHeader title="E-posta kuyruğu" description="Sistem e-postaları sırayla gönderilir. Hatalı olanlar yeniden denenebilir." actions={<RunOutboxNowButton />} />
      <nav aria-label="Duruma göre filtrele" className="tabs">
        {filters.map(([val, label, count]) => (
          <Link key={val} href={val ? `${base}?status=${val}` : base} aria-current={(sp.status ?? "") === val ? "page" : undefined} className="tab">
            {label}{count !== undefined && <span className="badge plain">{count}</span>}
          </Link>
        ))}
      </nav>
      <Card flush>
        {data.items.length === 0 ? <Empty title={sp.status ? "Bu durumda e-posta yok" : "Henüz e-posta yok"} icon={<Mail aria-hidden />} action={sp.status && <Link href={base} className="btn">Tümünü göster</Link>}>{sp.status ? undefined : "Sistem bir e-posta hazırladığında burada görünür."}</Empty> : (
          <Table caption="E-posta kayıtları">
            <thead><tr><th scope="col">Alıcı</th><th scope="col">Konu</th><th scope="col">Durum</th><th scope="col">Deneme</th><th scope="col">Oluşturulma</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m.id}>
                  <td>{m.toEmail}</td>
                  <td className="text-muted">{TEMPLATE[m.template] ?? m.template}</td>
                  <td>
                    <Badge tone={STATUS[m.status]?.tone}>{STATUS[m.status]?.label ?? m.status}</Badge>
                    {m.lastError && <div className="mt-1 max-w-xs text-[0.9375rem] text-muted">{m.lastError}</div>}
                  </td>
                  <td>{m.attempts}</td>
                  <td className="whitespace-nowrap text-muted">{formatDateTR(m.createdAt, dateTime)}</td>
                  <td className="text-right">{m.status === "failed" && <RetryOutboxButton outboxId={m.id} />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pager page={pageNumber(sp.sayfa)} hasNext={data.hasNext} href={(n) => `${base}?${new URLSearchParams({ ...(sp.status && { status: sp.status }), sayfa: String(n) })}`} />
      </Card>
      <Card title="E-posta şablonları" flush>
        <ul className="divide-y divide-line">
          {templates.map((t) => (
            <li key={t.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex items-center gap-2">{t.label}{t.customized && <Badge tone="info">Özelleştirilmiş</Badge>}</span>
              <span className="flex items-center gap-2">
                {t.customized && (
                  <ActionForm action={resetTemplateAction}>
                    <input type="hidden" name="key" value={t.key} />
                    <ConfirmButton className="btn btn-ghost btn-sm" message={`"${t.label}" şablonu varsayılan metne dönecek.`} confirmLabel="Geri dön">Varsayılana dön</ConfirmButton>
                  </ActionForm>
                )}
                <Modal className="btn btn-sm" trigger="Düzenle" title={`Şablon: ${t.label}`}><EmailTemplateForm template={t} /></Modal>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
