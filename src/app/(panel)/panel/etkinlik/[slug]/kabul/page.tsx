import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader, Stat, Table, dateTime, type Tone } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { getAdmissionOverview } from "@/modules/admissions/service";
import { OrganizerAdmissionActions } from "@/modules/admissions/ui/AdmissionControls";
import { CATEGORY_LABELS } from "@/modules/applications/labels";
import { getEventBySlug } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kabul ve katılım onayı — BAUNTEK Game Jam" };

const OFFER: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Onay bekliyor", tone: "warn" },
  confirmed: { label: "Onaylandı", tone: "ok" },
  declined: { label: "Reddedildi", tone: "danger" },
  expired: { label: "Süresi doldu", tone: "neutral" },
  revoked: { label: "İptal", tone: "neutral" },
};

export default async function EventAdmissionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("application.review", { eventId: event.id });
  const data = await getAdmissionOverview(actor, event.id);

  return (
    <>
      <PageHeader
        title="Kabul ve davetler"
        description="Asil adaylara davet gider. Yanıt vermeyenin yeri sıradaki yedeğe geçer."
        actions={<OrganizerAdmissionActions eventId={event.id} uninvitedAcceptedCount={data.uninvitedAcceptedCount} />}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(["programmer", "designer"] as const).map((cat) => {
          const s = data.summary[cat];
          return <Stat key={cat} label={`${CATEGORY_LABELS[cat]} kontenjanı`} value={<>{s.confirmed}<span className="text-muted">/{s.quota}</span></>} sub={`${s.pending} davet yanıt bekliyor`} />;
        })}
        <Stat label="Davet bekleyen asil" value={data.uninvitedAcceptedCount} tone={data.uninvitedAcceptedCount > 0 ? "warn" : undefined} />
        <Stat label="Sıradaki yedek" value={data.uninvitedWaitlistCount} />
      </div>
      <Card title="Davetler" flush>
        {data.offers.length === 0 ? <Empty title="Henüz davet yok">Başvurular sayfasında asil ve yedekleri belirledikten sonra davetleri buradan gönder.</Empty> : (
          <Table caption="Gönderilen davetler">
            <thead><tr><th scope="col">Aday</th><th scope="col">Kategori</th><th scope="col">Durum</th><th scope="col">Son onay</th></tr></thead>
            <tbody>
              {data.offers.map(({ offer, fullName, studentNo, email }) => (
                <tr key={offer.id}>
                  <td><div className="font-medium">{fullName}</div><div className="hint">{studentNo} · {email}</div></td>
                  <td>{CATEGORY_LABELS[offer.category as keyof typeof CATEGORY_LABELS] ?? offer.category}</td>
                  <td><Badge tone={OFFER[offer.status]?.tone}>{OFFER[offer.status]?.label ?? offer.status}</Badge></td>
                  <td className="whitespace-nowrap text-muted">{formatDateTR(offer.expiresAt, dateTime)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
