import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell, ROLE_LABELS } from "@/components/panel/EventShell";
import QrCode from "@/components/ui/QrCode";
import { env } from "@/lib/env";
import { listEventCertificates, listMyCertificates } from "@/modules/certificates/service";
import { BulkIssueCertificatesForm, IssueCertificateForm, RevokeCertificateForm } from "@/modules/certificates/ui/CertificateForms";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sertifikalar — BAUNTEK Game Jam" };

export default async function EventCertificatesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { user, actor } = await requireCan("certificate.access", { eventId: event.id });
  const isManager = can(actor, "certificate.manage", { eventId: event.id });

  const [certs, members, unreadCount] = await Promise.all([
    isManager ? listEventCertificates(actor, event.id) : listMyCertificates(actor, event.id),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
    countUnreadNotifications(actor),
  ]);

  const appUrl = env().APP_URL.replace(/\/$/, "");

  // Aynı kullanıcının birden fazla rolü varsa dropdown'da tekilleştir
  const uniqMembers = Array.from(
    new Map(members.map((m) => [m.userId, { userId: m.userId, fullName: m.fullName, roleLabel: ROLE_LABELS[m.role] }])).values(),
  );

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="sertifikalar" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{isManager ? `Sertifikalar (${certs.length})` : "Sertifikalarım"}</h1>

      {isManager && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="px-card p-6">
            <h2 className="mb-4 text-xl font-bold">Tekil sertifika düzenle</h2>
            <IssueCertificateForm eventId={event.id} members={uniqMembers} />
          </section>
          <section className="px-card p-6">
            <h2 className="mb-4 text-xl font-bold">Toplu sertifika düzenle</h2>
            <BulkIssueCertificatesForm eventId={event.id} />
          </section>
        </div>
      )}

      <section className="px-card p-6 space-y-4 text-sm">
        <h2 className="text-xl font-bold">{isManager ? "Düzenlenen tüm belgeler" : "Bu etkinlikteki belgelerim"}</h2>
        {certs.length === 0 ? (
          <p className="text-muted">Henüz düzenlenmiş sertifika bulunmuyor.</p>
        ) : (
          <ul className="space-y-3">
            {certs.map((c) => {
              const verifyUrl = `${appUrl}/sertifika/${c.verifyCode}`;
              return (
                <li key={c.id} className="border-2 border-[var(--border)] p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-base font-bold">
                        {c.snapshot.fullName} — {c.snapshot.kindLabel}
                      </div>
                      <div className="font-mono text-xs text-muted">
                        Seri no: {c.serial} · Düzenlenme: {c.snapshot.issuedDateTR} · Durum:{" "}
                        <strong className={c.status === "valid" ? "" : "text-danger"}>
                          {c.status === "valid" ? "Geçerli ✓" : `İptal edildi (${c.revokeReason})`}
                        </strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/sertifika/${c.verifyCode}`} className="px-btn bg-surface px-3 py-1 text-xs">QR Doğrula ↗</Link>
                      <a href={`/api/certificates/${c.id}/pdf`} className="px-btn bg-accent px-3 py-1 text-xs text-on-accent">PDF İndir</a>
                    </div>
                  </div>
                  <details className="text-xs">
                    <summary className="cursor-pointer font-mono text-muted underline underline-offset-4">
                      QR doğrulama kodunu göster
                    </summary>
                    <div className="mt-2 flex flex-wrap items-center gap-4 border border-[var(--border)] bg-surface-2 p-3">
                      <QrCode value={verifyUrl} size={120} label={`Sertifika ${c.serial} QR doğrulama kodu`} />
                      <div className="space-y-1 font-mono text-[11px] break-all">
                        <div className="font-bold">Doğrulama adresi:</div>
                        <div>{verifyUrl}</div>
                      </div>
                    </div>
                  </details>
                  {isManager && c.status === "valid" && (
                    <RevokeCertificateForm eventId={event.id} certificateId={c.id} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </EventShell>
  );
}
