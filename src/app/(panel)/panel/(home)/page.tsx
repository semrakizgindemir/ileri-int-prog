import { Award, CalendarRange, ChevronRight, Download, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { APPLICATION_TONE, EVENT_STATUS, ROLE_LABELS, STUDENT_TONE } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, Stat, Table, dateTime } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { listMyOffers } from "@/modules/admissions/service";
import { STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { listMyApplications } from "@/modules/applications/service";
import { listMyCertificates } from "@/modules/certificates/service";
import { getApplicationWindow, getEventsByIds, listEventsForAdmin, listPublishedEvents } from "@/modules/events/service";
import type { Role } from "@/modules/identity/authorization";
import { requireUser } from "@/modules/identity/context";
import { listEmailOutbox } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel — BAUNTEK Game Jam" };

export default async function PanelPage() {
  const { user, actor } = await requireUser();

  const [adminEvents, outbox, publishedEvents, myApps, myOffers, myCerts] = await Promise.all([
    actor.isSystemAdmin ? listEventsForAdmin(actor) : Promise.resolve([]),
    actor.isSystemAdmin ? listEmailOutbox(actor, {}) : Promise.resolve(null),
    listPublishedEvents(),
    listMyApplications(actor),
    listMyOffers(actor),
    listMyCertificates(actor),
  ]);

  // Aynı etkinlikte birden çok rol varsa tek satırda gösterilir.
  const rolesByEvent = new Map<string, Role[]>();
  for (const m of actor.memberships) {
    if (m.role === "applicant") continue;
    const arr = rolesByEvent.get(m.eventId) ?? [];
    if (!arr.includes(m.role)) arr.push(m.role);
    rolesByEvent.set(m.eventId, arr);
  }
  const memberEvents = rolesByEvent.size > 0 ? await getEventsByIds([...rolesByEvent.keys()]) : [];
  const showApplicant = (!actor.isSystemAdmin && memberEvents.length === 0) || myApps.length > 0 || myOffers.length > 0;
  const pendingOffers = myOffers.filter((o) => o.offer.status === "pending");
  // Zaten başvurulmuş veya görevli olunan etkinlik "başvuruya açık" listesinde tekrarlanmaz.
  const candidates = showApplicant ? publishedEvents.filter((e) => !myApps.some((a) => a.application.eventId === e.id) && !rolesByEvent.has(e.id)) : [];
  const windows = await Promise.all(candidates.map((e) => getApplicationWindow(e.id)));
  const openEvents = candidates.filter((_, i) => windows[i]?.open);

  return (
    <>
      <PageHeader
        title={`Merhaba, ${user.fullName.split(" ")[0]}`}
        description={actor.isSystemAdmin ? "Tüm etkinlikler ve sistem durumu." : "Etkinliklerin, başvuruların ve belgelerin."}
        actions={actor.isSystemAdmin && <Link href="/panel/yonetim/etkinlikler" className="btn btn-primary">Etkinlikleri yönet</Link>}
      />

      {pendingOffers.map((o) => (
        <div key={o.offer.id} className="notice notice-warn items-center">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-fg">{o.eventName}: katılım davetin var</p>
            <p>Son onay: {formatDateTR(o.offer.expiresAt, dateTime)}. Süre dolarsa yerin yedek listeye geçer.</p>
          </div>
          <Link href={`/etkinlik/${o.eventSlug}/basvuru`} className="btn btn-primary btn-sm">Yanıtla</Link>
        </div>
      ))}

      {actor.isSystemAdmin && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Yayındaki etkinlik" value={adminEvents.filter((e) => e.status === "published").length} sub={`toplam ${adminEvents.length}`} href="/panel/yonetim/etkinlikler" />
            <Stat label="Taslak etkinlik" value={adminEvents.filter((e) => e.status === "draft").length} href="/panel/yonetim/etkinlikler" />
            <Stat label="Bekleyen e-posta" value={outbox?.summary.pending ?? 0} href="/panel/yonetim/eposta?status=pending" />
            <Stat label="Hatalı e-posta" value={outbox?.summary.failed ?? 0} tone={outbox?.summary.failed ? "danger" : undefined} href="/panel/yonetim/eposta?status=failed" />
          </div>
          <Card title="Tüm etkinlikler" flush={adminEvents.length > 0}>
            {adminEvents.length === 0 ? (
              <Empty title="Henüz etkinlik yok" icon={<CalendarRange aria-hidden />} action={<Link href="/panel/yonetim/etkinlikler" className="btn btn-primary">Etkinlik aç</Link>} />
            ) : (
              <Table caption="Tüm etkinlikler">
                <thead><tr><th scope="col">Etkinlik</th><th scope="col">Yıl</th><th scope="col">Durum</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
                <tbody>
                  {adminEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td className="font-medium">{ev.name}</td>
                      <td>{ev.year}</td>
                      <td><Badge tone={EVENT_STATUS[ev.status]?.tone}>{EVENT_STATUS[ev.status]?.label ?? ev.status}</Badge></td>
                      <td className="text-right"><Link href={`/panel/etkinlik/${ev.slug}`} className="btn btn-sm">Aç</Link></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      )}

      {memberEvents.length > 0 && (
        <Card title="Etkinliklerim" flush>
          <ul className="divide-y divide-line">
            {memberEvents.map((ev) => (
              <li key={ev.id}>
                <Link href={`/panel/etkinlik/${ev.slug}`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{ev.name} <span className="font-normal text-muted">{ev.year}</span></span>
                    <span className="hint">{(rolesByEvent.get(ev.id) ?? []).map((r) => ROLE_LABELS[r]).join(", ")}</span>
                  </span>
                  <Badge tone={EVENT_STATUS[ev.status]?.tone}>{EVENT_STATUS[ev.status]?.label ?? ev.status}</Badge>
                  <ChevronRight aria-hidden className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {showApplicant && (
        <Card title="Başvurularım" flush={myApps.length > 0}>
          {myApps.length === 0 ? (
            <Empty title="Henüz başvurun yok" icon={<FileText aria-hidden />}>Aşağıdaki açık etkinliklerden birine başvurabilirsin.</Empty>
          ) : (
            <Table caption="Başvurularım">
              <thead><tr><th scope="col">Etkinlik</th><th scope="col">Sonuç</th><th scope="col">Öğrenci doğrulama</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
              <tbody>
                {myApps.map(({ application: a, eventName, eventSlug, eventYear }) => (
                  <tr key={a.id}>
                    <td className="font-medium">{eventName} <span className="font-normal text-muted">{eventYear}</span></td>
                    <td><Badge tone={APPLICATION_TONE[a.status]}>{STATUS_LABELS[a.status] ?? a.status}</Badge></td>
                    <td><Badge tone={STUDENT_TONE[a.studentStatus]}>{STUDENT_STATUS_LABELS[a.studentStatus] ?? a.studentStatus}</Badge></td>
                    <td className="text-right"><Link href={`/etkinlik/${eventSlug}/basvuru`} className="btn btn-sm">Görüntüle</Link></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {showApplicant && (
        <Card title="Başvuruya açık etkinlikler" flush={openEvents.length > 0}>
          {openEvents.length === 0 ? <p className="text-muted">Şu anda başvurabileceğin başka etkinlik yok.</p> : (
            <ul className="divide-y divide-line">
              {openEvents.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <div className="font-medium">{ev.name} <span className="font-normal text-muted">{ev.year}</span></div>
                    {ev.applicationDeadline && <div className="hint">Son başvuru: {formatDateTR(ev.applicationDeadline, { day: "numeric", month: "long", year: "numeric" })}</div>}
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/etkinlik/${ev.slug}`} className="btn btn-sm">Ayrıntılar</Link>
                    <Link href={`/etkinlik/${ev.slug}/basvuru`} className="btn btn-primary btn-sm">Başvur</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {myCerts.length > 0 && (
        <Card title="Sertifikalarım" flush>
          <ul className="divide-y divide-line">
            {myCerts.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                <Award aria-hidden className="size-5 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{c.snapshot.kindLabel}</div>
                  <div className="hint">{c.snapshot.eventName} {c.snapshot.eventYear} · {c.serial}</div>
                </div>
                <Badge tone={c.status === "valid" ? "ok" : "danger"}>{c.status === "valid" ? "Geçerli" : "İptal edildi"}</Badge>
                <div className="flex gap-2">
                  <Link href={`/sertifika/${c.verifyCode}`} className="btn btn-sm">Doğrula</Link>
                  <a href={`/api/certificates/${c.id}/pdf`} className="btn btn-sm"><Download aria-hidden />PDF indir</a>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
