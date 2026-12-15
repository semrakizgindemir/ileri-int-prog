import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar, ROLE_LABELS, STATUS_BADGE, workspaceTitleFor } from "@/components/panel/EventShell";
import { formatDateTR } from "@/lib/datetime";
import { listMyOffers } from "@/modules/admissions/service";
import { STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { listMyApplications } from "@/modules/applications/service";
import { listMyCertificates } from "@/modules/certificates/service";
import { getEventsByIds, listEventsForAdmin, listPublishedEvents } from "@/modules/events/service";
import type { Role } from "@/modules/identity/authorization";
import { requireUser } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel — BAUNTEK Game Jam" };

export default async function PanelPage() {
  const { user, actor } = await requireUser();
  const wsTitle = workspaceTitleFor(actor);

  const [unreadCount, adminEvents, publishedEvents, myApps, myOffers, myCerts] = await Promise.all([
    countUnreadNotifications(actor),
    actor.isSystemAdmin ? listEventsForAdmin(actor) : Promise.resolve([]),
    listPublishedEvents(),
    listMyApplications(actor),
    listMyOffers(actor),
    listMyCertificates(actor),
  ]);

  // Etkinlik bazlı rolleri tekilleştir (aynı etkinlikte 2 rolü varsa tek kartta iki rozet)
  const rolesByEvent = new Map<string, Role[]>();
  for (const m of actor.memberships) {
    if (m.role === "applicant") continue;
    const arr = rolesByEvent.get(m.eventId) ?? [];
    if (!arr.includes(m.role)) arr.push(m.role);
    rolesByEvent.set(m.eventId, arr);
  }
  const memberEvents = rolesByEvent.size > 0 ? await getEventsByIds([...rolesByEvent.keys()]) : [];
  const isApplicantOnly = !actor.isSystemAdmin && memberEvents.length === 0;
  const appliedEventIds = new Set(myApps.map((a) => a.application.eventId));

  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel={wsTitle} unreadCount={unreadCount} />
      <main className="mx-auto max-w-5xl px-4 py-10 space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted">{wsTitle}</p>
            <h1 className="mt-1 font-pixel text-3xl font-bold">Merhaba, {user.fullName.split(" ")[0]}</h1>
          </div>
          {unreadCount > 0 && (
            <Link href="/panel/bildirimler" className="px-btn bg-accent px-4 py-2 text-sm text-on-accent">
              {unreadCount} okunmamış bildirim →
            </Link>
          )}
        </header>

        {/* 1) SİSTEM YÖNETİCİSİ ÇALIŞMA ALANI */}
        {actor.isSystemAdmin && (
          <>
            <section className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <Link href="/panel/yonetim/kullanicilar" className="px-card px-card-hover p-5">
                <div className="font-mono text-xs text-muted">SİSTEM</div>
                <div className="mt-1 font-pixel text-lg font-bold">Kullanıcılar</div>
                <p className="mt-1 text-xs text-muted">Hesap aç, ara, etkinleştir, rolleri gör.</p>
              </Link>
              <Link href="/panel/yonetim/etkinlikler" className="px-card px-card-hover p-5">
                <div className="font-mono text-xs text-muted">SİSTEM</div>
                <div className="mt-1 font-pixel text-lg font-bold">Etkinlikler</div>
                <p className="mt-1 text-xs text-muted">Yeni taslak aç ({adminEvents.length} etkinlik).</p>
              </Link>
              <Link href="/panel/yonetim/fakulteler" className="px-card px-card-hover p-5">
                <div className="font-mono text-xs text-muted">KATALOG</div>
                <div className="mt-1 font-pixel text-lg font-bold">Fakülte & bölüm</div>
                <p className="mt-1 text-xs text-muted">Başvuru formundaki fakülte/bölüm listesi.</p>
              </Link>
              <Link href="/panel/yonetim/denetim" className="px-card px-card-hover p-5">
                <div className="font-mono text-xs text-muted">GÜVENLİK</div>
                <div className="mt-1 font-pixel text-lg font-bold">Denetim günlüğü</div>
                <p className="mt-1 text-xs text-muted">Tüm kritik işlemlerin değişmez kaydı.</p>
              </Link>
              <Link href="/panel/yonetim/eposta" className="px-card px-card-hover p-5">
                <div className="font-mono text-xs text-muted">OPERASYON</div>
                <div className="mt-1 font-pixel text-lg font-bold">E-posta kuyruğu</div>
                <p className="mt-1 text-xs text-muted">Outbox takibi, şimdi gönder, yeniden dene.</p>
              </Link>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold">Tüm etkinlikler ({adminEvents.length})</h2>
              {adminEvents.length === 0 ? (
                <p className="px-card p-6 text-sm text-muted">Henüz etkinlik açılmamış.</p>
              ) : (
                <ul className="space-y-3">
                  {adminEvents.map((ev) => (
                    <li key={ev.id} className="px-card flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <Link href={`/panel/etkinlik/${ev.slug}`} className="font-bold hover:text-accent">
                          {ev.name} <span className="font-mono text-sm font-normal text-muted">({ev.year})</span>
                        </Link>
                        <div className="mt-0.5 font-mono text-xs text-muted">/{ev.slug} · {STATUS_BADGE[ev.status] ?? ev.status}</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/panel/etkinlik/${ev.slug}`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">Yönetim paneli</Link>
                        <Link href={`/panel/etkinlik/${ev.slug}/ayarlar`} className="px-btn bg-surface px-3 py-1.5 text-xs">Ayarlar</Link>
                        <Link href={`/panel/etkinlik/${ev.slug}/uyeler`} className="px-btn bg-surface px-3 py-1.5 text-xs">Üyeler</Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {/* 2) ORGANİZATÖR / EĞİTMEN / JÜRİ / KATILIMCI — GÖREVLİ OLUNAN ETKİNLİKLER */}
        {memberEvents.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Görevli ve katılımcı olduğun etkinlikler</h2>
            <ul className="space-y-3">
              {memberEvents.map((ev) => {
                const roles = rolesByEvent.get(ev.id) ?? [];
                return (
                  <li key={ev.id}>
                    <Link href={`/panel/etkinlik/${ev.slug}`} className="px-card px-card-hover flex flex-wrap items-center justify-between gap-3 p-5">
                      <div>
                        <div className="text-lg font-bold">
                          {ev.name} <span className="font-mono text-sm font-normal text-muted">{ev.year}</span>
                        </div>
                        <div className="mt-1 text-xs text-muted">{STATUS_BADGE[ev.status] ?? ev.status} · Çalışma alanını aç →</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {roles.map((r) => (
                          <span key={r} className="border-2 border-[var(--border)] bg-surface-2 px-2.5 py-0.5 font-mono text-xs font-bold">
                            {ROLE_LABELS[r]}
                          </span>
                        ))}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* 3) BAŞVURU ADAYI PORTALI (veya aktif başvurusu/daveti olan herkes) */}
        {(isApplicantOnly || myApps.length > 0 || myOffers.length > 0) && (
          <>
            {myOffers.some((o) => o.offer.status === "pending") && (
              <section className="px-card border-accent p-6 space-y-3">
                <h2 className="text-xl font-bold">Bekleyen katılım davetlerin</h2>
                <ul className="space-y-2 text-sm">
                  {myOffers
                    .filter((o) => o.offer.status === "pending")
                    .map((o) => (
                      <li key={o.offer.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-2">
                        <div>
                          <strong>{o.eventName}</strong> — Son onay: {formatDateTR(o.offer.expiresAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                        </div>
                        <Link href={`/etkinlik/${o.eventSlug}/basvuru`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">
                          Onayla / Reddet →
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-xl font-bold">Başvurularım ({myApps.length})</h2>
              {myApps.length === 0 ? (
                <p className="px-card p-5 text-sm text-muted">Henüz bir etkinliğe başvurmadın. Aşağıdaki açık etkinliklerden hemen başvurabilirsin.</p>
              ) : (
                <ul className="space-y-3">
                  {myApps.map(({ application: a, eventName, eventSlug, eventYear }) => (
                    <li key={a.id} className="px-card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                      <div>
                        <div className="font-bold">{eventName} ({eventYear})</div>
                        <div className="mt-1 font-mono text-xs text-muted">
                          Sonuç: <strong>{STATUS_LABELS[a.status] ?? a.status}</strong> · Öğrenci durumu: <strong>{STUDENT_STATUS_LABELS[a.studentStatus] ?? a.studentStatus}</strong>
                        </div>
                      </div>
                      <Link href={`/etkinlik/${eventSlug}/basvuru`} className="px-btn bg-surface px-3 py-1.5 text-xs">
                        Başvurumu görüntüle / düzenle
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold">Başvuruya açık etkinlikler</h2>
              {publishedEvents.length === 0 ? (
                <p className="px-card p-5 text-sm text-muted">Şu anda başvuruya açık etkinlik bulunmuyor.</p>
              ) : (
                <ul className="space-y-3">
                  {publishedEvents.map((ev) => (
                    <li key={ev.id} className="px-card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                      <div>
                        <div className="font-bold">{ev.name} ({ev.year})</div>
                        {ev.applicationDeadline && (
                          <div className="mt-0.5 font-mono text-xs text-muted">
                            Son başvuru: {formatDateTR(ev.applicationDeadline, { day: "numeric", month: "long", year: "numeric" })}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Link href={`/etkinlik/${ev.slug}`} className="px-btn bg-surface px-3 py-1.5 text-xs">Detay</Link>
                        <Link href={`/etkinlik/${ev.slug}/basvuru`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">
                          {appliedEventIds.has(ev.id) ? "Başvurumu aç" : "Başvur →"}
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {/* 4) SERTİFİKALARIM */}
        {myCerts.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Sertifikalarım ({myCerts.length})</h2>
            <ul className="space-y-2 text-sm">
              {myCerts.map((c) => (
                <li key={c.id} className="px-card flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <strong>{c.snapshot.kindLabel}</strong> — {c.snapshot.eventName} ({c.snapshot.eventYear})
                    <div className="font-mono text-xs text-muted">{c.serial} · {c.status === "valid" ? "Geçerli" : "İptal edildi"}</div>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/sertifika/${c.verifyCode}`} className="px-btn bg-surface px-3 py-1.5 text-xs">Doğrula</Link>
                    <a href={`/api/certificates/${c.id}/pdf`} className="px-btn bg-accent px-3 py-1.5 text-xs text-on-accent">PDF İndir</a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
