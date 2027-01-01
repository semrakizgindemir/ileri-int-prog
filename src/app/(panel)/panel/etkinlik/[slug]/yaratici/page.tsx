import { Lightbulb, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, Facts, PageHeader, Table, paged } from "@/components/panel/ui";
import { getCreativeConfig, getMyCreativeInput, isCreativeClosed, listCreativeCompletion } from "@/modules/creative/service";
import CreativeForm from "@/modules/creative/ui/CreativeForm";
import { getEventBySlug } from "@/modules/events/service";
import { can, hasRole } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Yaratıcı girdiler — BAUNTEK Game Jam" };

export default async function EventCreativePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });
  const canManage = can(actor, "creative.manage", { eventId: event.id });
  const canSubmit = can(actor, "creative.submit", { eventId: event.id }) && (!canManage || hasRole(actor, event.id, "participant"));
  // Rol izolasyonu: jüri ve eğitmen yaratıcı girdi sayfasına giremez (404).
  if (!canSubmit && !canManage) notFound();

  const [cfg, mine, completion] = await Promise.all([
    getCreativeConfig(event.id),
    canSubmit ? getMyCreativeInput(actor, event.id) : Promise.resolve(null),
    canManage ? listCreativeCompletion(actor, event.id) : Promise.resolve(null),
  ]);

  const closed = isCreativeClosed(event) || event.status === "archived";
  const done = completion?.filter((c) => c.submitted).length ?? 0;
  const { rows, pager } = paged(completion ?? [], sp, `/panel/etkinlik/${slug}/yaratici`);
  return (
    <>
      <PageHeader
        title={canSubmit ? "Yaratıcı girdilerim" : "Yaratıcı girdiler"}
        description={canSubmit ? closed ? "Yarışma başladı, girdiler artık değişmiyor." : "Takımlar kurulana kadar diğer katılımcılardan gizlidir. Yarışma başlayana kadar güncelleyebilirsin." : `${completion?.length ?? 0} katılımcıdan ${done} kişi tamamladı.`}
      />
      {canSubmit && closed && (mine ? (
        <Card title="Gönderdiğin girdiler">
          <Facts items={[
            ["Kavramlar", mine.concepts.join(", ")],
            ["Renkler", <span key="r" className="flex gap-2">{mine.colors.map((c, i) => <svg key={i} role="img" aria-label={c} width="28" height="28"><rect x="0.5" y="0.5" width="27" height="27" fill={c} className="stroke-[var(--line-strong)]" /></svg>)}</span>],
            ...(mine.sentence ? [["İlham cümlesi", mine.sentence] as [string, string]] : []),
          ]} />
        </Card>
      ) : <Card><Empty title="Girdi göndermedin" icon={<Lightbulb aria-hidden />}>Girdiler yarışma başlayana kadar alınıyordu.</Empty></Card>)}
      {canSubmit && !closed && <Card><CreativeForm eventId={event.id} conceptCount={cfg.conceptCount} colorCount={cfg.colorCount} sentence={cfg.sentence} initial={mine ?? null} /></Card>}
      {canManage && completion && (
        <Card flush>
          {completion.length === 0 ? <Empty title="Henüz katılımcı yok" icon={<UsersRound aria-hidden />}>Daveti kabul eden adaylar katılımcı olur, girdileri burada izlenir.</Empty> : (
            <Table caption="Yaratıcı girdi tamamlama durumu">
              <thead><tr><th scope="col">Katılımcı</th><th scope="col">Durum</th></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.userId}><td className="font-medium">{c.fullName}</td><td><Badge tone={c.submitted ? "ok" : "warn"}>{c.submitted ? "Gönderildi" : "Eksik"}</Badge></td></tr>
                ))}
              </tbody>
            </Table>
          )}
          {pager}
        </Card>
      )}
    </>
  );
}
