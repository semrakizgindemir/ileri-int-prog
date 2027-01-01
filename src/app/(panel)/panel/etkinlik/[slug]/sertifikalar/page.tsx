import { Award, Download, ExternalLink, Plus, QrCode as QrIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ROLE_LABELS } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, paged } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import QrCode from "@/components/ui/QrCode";
import { env } from "@/lib/env";
import { listCertificateTemplates, listEventCertificates, listMyCertificates } from "@/modules/certificates/service";
import { BulkIssueCertificatesForm, IssueCertificateForm, RevokeCertificateForm, CertificateTemplateForm } from "@/modules/certificates/ui/CertificateForms";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sertifikalar — BAUNTEK Game Jam" };

export default async function EventCertificatesPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("certificate.access", { eventId: event.id });
  const isManager = can(actor, "certificate.manage", { eventId: event.id });

  const [certs, members, templates] = await Promise.all([
    isManager ? listEventCertificates(actor, event.id) : listMyCertificates(actor, event.id),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
    isManager ? listCertificateTemplates(actor, event.id) : Promise.resolve([]),
  ]);

  const { rows, pager } = paged(certs, sp, `/panel/etkinlik/${slug}/sertifikalar`);
  const appUrl = env().APP_URL.replace(/\/$/, "");

  // Aynı kullanıcının birden fazla rolü varsa dropdown'da tekilleştir
  const uniqMembers = Array.from(
    new Map(members.map((m) => [m.userId, { userId: m.userId, fullName: m.fullName, roleLabel: ROLE_LABELS[m.role] }])).values(),
  );

  return (
    <>
      <PageHeader
        title={isManager ? "Sertifikalar" : "Sertifikalarım"}
        description={isManager ? "Belge düzenle, iptal et. Her belge QR kodla doğrulanabilir." : "Belgelerini indir veya doğrulama bağlantısını paylaş."}
        actions={isManager && (
          <>
            <Modal trigger="Şablonlar" title="Belge şablonları" description="Bu etkinliğin belgelerinde kullanılan metinler.">
              <div className="space-y-2">
                {templates.map((t) => (
                  <details key={t.kind} className="border border-line px-3 py-1">
                    <summary className="cursor-pointer py-2 font-medium">{t.label}</summary>
                    <div className="my-2"><CertificateTemplateForm eventId={event.id} template={t} /></div>
                  </details>
                ))}
              </div>
            </Modal>
            <Modal trigger="Toplu düzenle" title="Toplu sertifika düzenle" description="Seçilen gruptaki uygun üyelere tek seferde belge düzenler."><BulkIssueCertificatesForm eventId={event.id} /></Modal>
            <Modal className="btn btn-primary" trigger={<><Plus aria-hidden />Sertifika</>} title="Sertifika düzenle"><IssueCertificateForm eventId={event.id} members={uniqMembers} /></Modal>
          </>
        )}
      />
      <Card flush>
        {certs.length === 0 ? <Empty title="Henüz sertifika yok" icon={<Award aria-hidden />}>{isManager ? "Etkinlik tamamlandığında belgeleri buradan düzenle." : "Belgen düzenlendiğinde burada görünür."}</Empty> : (
          <ul className="divide-y divide-line">
            {rows.map((c) => {
              const verifyUrl = `${appUrl}/sertifika/${c.verifyCode}`;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                  <div className="min-w-0 flex-1 basis-72">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{c.snapshot.fullName}</span><Badge tone={c.status === "valid" ? "ok" : "danger"}>{c.status === "valid" ? "Geçerli" : "İptal edildi"}</Badge></div>
                    <div className="hint">{c.snapshot.kindLabel} · {c.serial} · {c.snapshot.issuedDateTR}</div>
                    {c.revokeReason && <div className="hint">İptal gerekçesi: {c.revokeReason}</div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`/api/certificates/${c.id}/pdf`} className="btn btn-sm"><Download aria-hidden />PDF indir</a>
                    <Modal inArchive size="sm" className="btn btn-sm" trigger={<><QrIcon aria-hidden />Doğrulama</>} triggerLabel={`${c.serial}: doğrulama kodu`} title="Doğrulama kodu" description={c.serial}>
                      <div className="flex flex-col items-center gap-4 text-center">
                        <QrCode value={verifyUrl} size={180} label={`Sertifika ${c.serial} QR doğrulama kodu`} />
                        <p className="break-all text-muted">{verifyUrl}</p>
                        <Link href={`/sertifika/${c.verifyCode}`} className="btn"><ExternalLink aria-hidden />Doğrulama sayfasını aç</Link>
                      </div>
                    </Modal>
                    {isManager && c.status === "valid" && (
                      <Modal inArchive size="sm" className="btn btn-ghost btn-sm" trigger="İptal et" triggerLabel={`${c.serial}: iptal et`} title="Belgeyi iptal et" description={`${c.snapshot.fullName}, ${c.serial}`}><RevokeCertificateForm eventId={event.id} certificateId={c.id} /></Modal>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {pager}
      </Card>
    </>
  );
}
