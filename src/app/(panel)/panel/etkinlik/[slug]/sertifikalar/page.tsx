import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventShell, ROLE_LABELS } from "@/components/panel/EventShell";
import { listEventCertificates, listMyCertificates } from "@/modules/certificates/service";
import { IssueCertificateForm, RevokeCertificateForm } from "@/modules/certificates/ui/CertificateForms";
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

  // Aynı kullanıcının birden fazla rolü varsa dropdown'da tekilleştir
  const uniqMembers = Array.from(
    new Map(members.map((m) => [m.userId, { userId: m.userId, fullName: m.fullName, roleLabel: ROLE_LABELS[m.role] }])).values(),
  );

  return (
    <EventShell actor={actor} userName={user.fullName} event={event} active="sertifikalar" unreadCount={unreadCount}>
      <h1 className="font-pixel text-3xl font-bold">{isManager ? `Sertifikalar (${certs.length})` : "Sertifikalarım"}</h1>

      {isManager && (
        <section className="px-card p-6">
          <h2 className="mb-4 text-xl font-bold">Yeni sertifika düzenle</h2>
          <IssueCertificateForm eventId={event.id} members={uniqMembers} />
        </section>
      )}

      <section className="px-card p-6 space-y-4 text-sm">
        <h2 className="text-xl font-bold">{isManager ? "Düzenlenen tüm belgeler" : "Bu etkinlikteki belgelerim"}</h2>
        {certs.length === 0 ? (
          <p className="text-muted">Henüz düzenlenmiş sertifika bulunmuyor.</p>
        ) : (
          <ul className="space-y-3">
            {certs.map((c) => (
              <li key={c.id} className="border-2 border-[var(--border)] p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-bold">
                      {c.snapshot.fullName} — {c.snapshot.kindLabel}
                    </div>
                    <div className="font-mono text-xs text-muted">
                      Seri no: {c.serial} · Düzenlenme: {c.snapshot.issuedDateTR} · Durum:{" "}
                      <strong className={c.status === "valid" ? "" : "text-red-700"}>
                        {c.status === "valid" ? "Geçerli ✓" : `İptal edildi (${c.revokeReason})`}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/sertifika/${c.verifyCode}`} className="px-btn bg-surface px-3 py-1 text-xs">QR Doğrula ↗</Link>
                    <a href={`/api/certificates/${c.id}/pdf`} className="px-btn bg-band px-3 py-1 text-xs text-on-band">PDF İndir</a>
                  </div>
                </div>
                {isManager && c.status === "valid" && (
                  <RevokeCertificateForm eventId={event.id} certificateId={c.id} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </EventShell>
  );
}
