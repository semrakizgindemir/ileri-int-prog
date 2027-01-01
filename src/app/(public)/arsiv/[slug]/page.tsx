import type { Metadata } from "next";
import PixelMark from "@/components/ui/PixelMark";
import Link from "next/link";
import { notFound } from "next/navigation";
import SceneStrip from "@/components/panel/SceneStrip";
import { formatDateTR } from "@/lib/datetime";
import { STOPS } from "@/lib/landing-data";
import { getArchivedEventDetail } from "@/modules/archive/service";
import { SHOWCASE_LABELS, STAGE_LABELS } from "@/modules/events/labels";
import { can } from "@/modules/identity/authorization";
import { getCurrentUser } from "@/modules/identity/context";
import { areResultsAnnounced } from "@/modules/judging/service";

export const dynamic = "force-dynamic";
const longDate = { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await getArchivedEventDetail((await params).slug);
  return { title: data ? `${data.event.name} — BAUNTEK Game Jam` : "Bulunamadı" };
}

/** Kalıcı arşiv sayfası (PDF 18, kabul 20): etkinliğin sabitlenmiş kendi teması korunur, gizli/kişisel veri yer almaz. */
export default async function ArchivedEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getArchivedEventDetail(slug);
  if (!data) notFound();

  const { event, stats, awards, content } = data;
  const [scored, user] = await Promise.all([areResultsAnnounced(event.id), getCurrentUser()]);
  // Ödül alanlar ödül sırasıyla önde
  const place = (title: string) => { const i = awards.findIndex((a) => a.winners.some((w) => w.gameTitle === title)); return i < 0 ? awards.length : i; };
  const games = [...data.games].sort((a, b) => place(a.title) - place(b.title));
  const photos = data.media.filter((m) => m.kind !== "video");
  const day = { day: "numeric", month: "long", year: "numeric" } as const;
  const when = [event.startsAt, event.endsAt].filter((d): d is Date => !!d).map((d) => formatDateTR(d, day)).join(" – ");
  return (
    <div data-palette={data.theme.palette} data-font={data.theme.font} className="skin min-h-screen bg-bg text-fg">
      <main>
      <SceneStrip weather={5} label="Etkinlik bitti: sürecin altı bayrağı da dikildi." flags={STOPS.map((s) => ({ label: s.label, on: true }))} />
      <div className="page">
        <Link href="/arsiv" className="font-medium underline underline-offset-4">Tüm arşiv</Link>
        <header className="arch-head">
          <div>
            <h1>{data.theme.heroTitle || event.name}</h1>
            <p className="home-kind">{when || event.year}</p>
            {event.tagline && <p className="home-lead">{event.tagline}</p>}
            {can(user?.actor ?? null, "event.panel.access", { eventId: event.id }) && <Link href={`/panel/etkinlik/${event.slug}`} className="pb mt-6">Etkinlik paneline git</Link>}
          </div>
          <dl>
            {([["katılımcı", stats.participants], ["takım", stats.teams], ["oyun", stats.games]] as const).map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </header>

        {games.length > 0 && (
          <section aria-labelledby="h-oyun">
            <h2 id="h-oyun">Oyunlar</h2>
            <ul className="arch-games">
              {games.map((g) => {
                const won = awards.filter((a) => a.winners.some((w) => w.gameTitle === g.title));
                return (
                  <li key={g.id}>
                    <Link href={`/oyun/${g.slug}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- yüklenen kapak yetkili uçtan gelir */}
                      {g.coverUrl ? <img src={g.coverUrl} alt="" className="size-32 shrink-0 object-cover" /> : <PixelMark name={g.slug} className="size-32" />}
                      <span>
                        {won.length > 0 && <em>{won.map((a) => a.name).join(", ")}</em>}
                        <b>{g.title}</b>
                        <small>{[g.teamName, g.genre].filter(Boolean).join(", ")}</small>
                        <span className="home-go">Oyna</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {scored && <Link href={`/etkinlik/${event.slug}/sonuclar`} className="pb mt-7">Jüri puanlarını gör</Link>}
          </section>
        )}

        {event.description && <section><h2>Neler oldu?</h2><p className="mt-4 max-w-[65ch] whitespace-pre-line text-lg">{event.description}</p></section>}

        {content.stages.length > 0 && (
          <section aria-labelledby="h-takvim">
            <h2 id="h-takvim">Takvim</h2>
            <ol className="mt-5">
              {content.stages.map((st) => (
                <li key={st.kind} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line py-4 text-lg">
                  <b>{STAGE_LABELS[st.kind]}</b>
                  <span className="text-muted">{[st.startsAt, st.endsAt].filter((d): d is Date => !!d).map((d) => formatDateTR(d, longDate)).join(" – ")}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {(["organizer", "instructor"] as const).map((k) => content.showcase[k].length > 0 && (
          <section key={k}><h2>{SHOWCASE_LABELS[k].plural}</h2><ul className="mt-4 flex flex-wrap gap-x-10 gap-y-3 text-lg font-bold">{content.showcase[k].map((i) => <li key={i.id}>{i.title}</li>)}</ul></section>
        ))}

        {content.showcase.sponsor.length > 0 && (
          <section><h2>Sponsorlar</h2><ul className="mt-4 flex flex-wrap gap-x-10 gap-y-3 text-lg font-bold">{content.showcase.sponsor.map((i) => <li key={i.id}>{i.title}</li>)}</ul></section>
        )}

        {photos.length > 0 && (
          <section>
            <h2>Kareler</h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- yalnızca herkese açık albüm kareleri */}
              {photos.map((m) => <li key={m.id}><img src={m.imageUrl} alt={m.caption ?? "Etkinlikten kare"} loading="lazy" className="aspect-square w-full object-cover" /></li>)}
            </ul>
          </section>
        )}
      </div>
      </main>
    </div>
  );
}
