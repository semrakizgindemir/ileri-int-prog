import { notFound } from "next/navigation";
import { getEventBySlug } from "@/modules/events/service";
import Link from "next/link";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";

export default async function EventPanelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Etkinlikte rolü olmayan herkes için 404: etkinliğin varlığı bile sızdırılmaz (kabul 07).
  const { actor } = await requireCan("event.panel.access", { eventId: event.id });

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
      <h1 className="mt-4 font-pixel text-4xl font-bold">{event.name}</h1>
      <p className="mt-2 font-mono text-sm text-muted">{event.year} · {event.status}</p>
      {can(actor, "member.manage", { eventId: event.id }) && (
        <Link href={`/panel/etkinlik/${event.slug}/uyeler`} className="px-btn mt-6 inline-flex px-4 py-2">Üyeler ve roller</Link>
      )}
      {can(actor, "event.manage", { eventId: event.id }) && (
        <Link href={`/panel/etkinlik/${event.slug}/ayarlar`} className="px-btn mt-6 ml-3 inline-flex px-4 py-2">Etkinlik ayarları</Link>
      )}
      {can(actor, "application.review", { eventId: event.id }) && (
        <>
          <Link href={`/panel/etkinlik/${event.slug}/basvurular`} className="px-btn mt-6 ml-3 inline-flex px-4 py-2">Başvurular ve seçim</Link>
          <Link href={`/panel/etkinlik/${event.slug}/kabul`} className="px-btn mt-6 ml-3 inline-flex px-4 py-2">Kabul ve davetler</Link>
        </>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href={`/panel/etkinlik/${event.slug}/egitim`} className="px-btn bg-surface px-4 py-2 text-sm">Eğitim kampı</Link>
        <Link href={`/panel/etkinlik/${event.slug}/yoklama`} className="px-btn bg-surface px-4 py-2 text-sm">Yoklama</Link>
        {can(actor, "payroll.view_own", { eventId: event.id }) && (
          <Link href={`/panel/etkinlik/${event.slug}/ucretler`} className="px-btn bg-surface px-4 py-2 text-sm">Ücretler / hakediş</Link>
        )}
        {(can(actor, "creative.submit", { eventId: event.id }) || can(actor, "creative.manage", { eventId: event.id })) && (
          <Link href={`/panel/etkinlik/${event.slug}/yaratici`} className="px-btn bg-surface px-4 py-2 text-sm">Yaratıcı girdiler</Link>
        )}
        <Link href={`/panel/etkinlik/${event.slug}/takimlar`} className="px-btn bg-surface px-4 py-2 text-sm">Takımlar</Link>
        <Link href={`/panel/etkinlik/${event.slug}/jam`} className="px-btn bg-surface px-4 py-2 text-sm">Game Jam</Link>
        <Link href={`/panel/etkinlik/${event.slug}/oyun`} className="px-btn bg-surface px-4 py-2 text-sm">Oyun teslim</Link>
        {(can(actor, "judging.manage", { eventId: event.id }) || can(actor, "judging.score", { eventId: event.id })) && (
          <Link href={`/panel/etkinlik/${event.slug}/juri`} className="px-btn bg-surface px-4 py-2 text-sm">Jüri ve sonuçlar</Link>
        )}
        {can(actor, "report.read", { eventId: event.id }) && (
          <Link href={`/panel/etkinlik/${event.slug}/ozet`} className="px-btn bg-surface px-4 py-2 text-sm">Özet ve raporlar</Link>
        )}
      </div>
      <p className="px-card mt-8 p-6 text-muted">Bu etkinliğin modülleri sonraki fazlarda burada görünecek.</p>
    </main>
  );
}
