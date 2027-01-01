import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Countdown from "@/components/landing/Countdown";
import PixelMark from "@/components/ui/PixelMark";
import { formatDateTR } from "@/lib/datetime";
import { getPublicShowcase, getPublicStages } from "@/modules/events/content-service";
import { SHOWCASE_LABELS, STAGE_LABELS } from "@/modules/events/labels";
import { getApplicationWindow, getTheme, getViewableEvent } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { getCurrentUser } from "@/modules/identity/context";
import { getEventResults } from "@/modules/judging/service";
import { listPublicLiveWall } from "@/modules/media/service";
import { listPublishedGamesForEvent } from "@/modules/submissions/service";

export const dynamic = "force-dynamic";
const FONT = { pixel: "font-pixel", block: "font-block", mono: "font-mono" } as const;
const longDate = { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await getViewableEvent(null, slug); // taslağın adı başlıkta bile sızmaz
  return { title: e ? `${e.name} — BAUNTEK Game Jam` : "Bulunamadı" };
}

export default async function EventPublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const actor = (await getCurrentUser())?.actor ?? null;
  const e = await getViewableEvent(actor, slug); // taslak: yalnızca yöneticiler; diğerleri 404
  if (!e) notFound();
  if (e.status === "archived") redirect(`/arsiv/${e.slug}`); // biten etkinliğin tek sayfası arşivdir
  const [theme, stages, showcase, win, publishedGames, liveWall, publicResults] = await Promise.all([
    getTheme(e.id),
    getPublicStages(e.id),
    getPublicShowcase(e.id),
    getApplicationWindow(e.id),
    listPublishedGamesForEvent(e.id),
    listPublicLiveWall(e.id, 12),
    getEventResults(null, e.id).catch(() => null),
  ]);
  const hasPanelAccess = can(actor, "event.panel.access", { eventId: e.id });
  const compact = theme.homeLayout === "compact";
  return (
    // Etkinliğin kendi paleti yalnızca bu alt ağaca uygulanır; başka etkinlik/sayfa etkilenmez.
    <div data-palette={theme.palette} className="skin min-h-screen bg-[var(--bg)] bg-cover bg-fixed text-[var(--fg)]" style={theme.backgroundUrl ? { backgroundImage: `url("${encodeURI(theme.backgroundUrl)}")` } : undefined}>
      {e.status === "draft" && <p role="status" className="bg-band py-2 text-center font-bold text-on-band">Taslak önizleme, yalnızca yöneticiler görür</p>}
      {theme.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- dış https görseli; yönetici girer, yalnızca https kabul edilir
        <img src={theme.coverUrl} alt="" referrerPolicy="no-referrer" className="h-48 w-full object-cover md:h-72" />
      )}
      <main className="page">
        <div className={`grid items-end gap-x-16 gap-y-10 ${compact ? "" : "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"}`}>
          <div>
            {theme.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- bkz. yukarı
              <img src={theme.logoUrl} alt={`${e.name} logosu`} referrerPolicy="no-referrer" className="mb-6 h-20 w-auto" />
            )}
            <h1 className={`event-title ${FONT[theme.font as keyof typeof FONT] ?? "font-pixel"}`} data-font={theme.font} data-compact={compact}>{theme.heroTitle ?? e.name}</h1>
            {e.kind && <p className="home-kind">{e.kind}</p>}
            {e.tagline && <p className="home-lead">{e.tagline}</p>}
            <div className="mt-8 flex flex-wrap gap-4">
              {win.open && <Link href={`/etkinlik/${e.slug}/basvuru`} className="pb pb-main">Başvur</Link>}
              {publicResults && <Link href={`/etkinlik/${e.slug}/sonuclar`} className="pb">Sonuçları gör</Link>}
              {hasPanelAccess && <Link href={`/panel/etkinlik/${e.slug}`} className="pb">Etkinlik paneline git</Link>}
            </div>
          </div>
          <div>
            {e.status === "published" && e.startsAt && e.startsAt > new Date() && <Countdown target={e.startsAt.toISOString()} label="başlangıca kalan" />}
            <dl className="home-dates">
              {e.applicationDeadline && <div><dt>Son başvuru</dt><dd>{formatDateTR(e.applicationDeadline, longDate)}</dd></div>}
              {e.startsAt && <div><dt>Başlangıç</dt><dd>{formatDateTR(e.startsAt, longDate)}</dd></div>}
              {e.endsAt && <div><dt>Bitiş</dt><dd>{formatDateTR(e.endsAt, longDate)}</dd></div>}
              {e.location && <div><dt>Konum</dt><dd>{e.location}</dd></div>}
              {e.contact && <div><dt>İletişim</dt><dd>{e.contact}</dd></div>}
            </dl>
          </div>
        </div>

        {stages.length > 0 && (
          <section aria-labelledby="asamalar">
            <h2 id="asamalar">Takvim</h2>
            <ol className="mt-5">
              {stages.map((st) => (
                <li key={st.kind} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line py-4 text-lg">
                  <b>{STAGE_LABELS[st.kind]}</b>
                  <span className="text-muted">{[st.startsAt, st.endsAt].filter((d): d is Date => !!d).map((d) => formatDateTR(d, longDate)).join(" – ")}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {e.description && <section><h2>Hakkında</h2><p className="mt-4 max-w-[68ch] whitespace-pre-line text-lg">{e.description}</p></section>}
        {e.rules && <section><h2>Kurallar</h2><p className="mt-4 max-w-[68ch] whitespace-pre-line text-lg">{e.rules}</p></section>}

        {(["organizer", "instructor"] as const).map((k) => showcase[k].length > 0 && (
          <section key={k} aria-labelledby={`v-${k}`}>
            <h2 id={`v-${k}`}>{SHOWCASE_LABELS[k].plural}</h2>
            <ul className="mt-5 grid gap-x-12 gap-y-6 sm:grid-cols-2">
              {showcase[k].map((i) => (
                <li key={i.id} className="flex gap-4">
                  {i.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- dış https görseli (yalnızca https kabul edilir)
                    <img src={i.imageUrl} alt="" referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 object-cover" />
                  )}
                  <div><div className="font-bold">{i.title}</div>{i.body && <p className="mt-1 whitespace-pre-line text-muted">{i.body}</p>}</div>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {showcase.sponsor.length > 0 && (
          <section aria-labelledby="v-sponsor">
            <h2 id="v-sponsor">{SHOWCASE_LABELS.sponsor.plural}</h2>
            <ul className="mt-5 flex flex-wrap gap-x-12 gap-y-6">
              {showcase.sponsor.map((i) => {
                const inner = (
                  <>
                    {i.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- dış https görseli (yalnızca https kabul edilir)
                      <img src={i.imageUrl} alt="" referrerPolicy="no-referrer" className="mb-2 h-12 w-auto" />
                    )}
                    <span className="font-bold">{i.title}</span>
                  </>
                );
                return (
                  <li key={i.id} className="text-lg">
                    {i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer nofollow">{inner}</a> : inner}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {publishedGames.length > 0 && (
          <section aria-labelledby="v-oyunlar">
            <h2 id="v-oyunlar">Yayınlanan oyunlar</h2>
            <ul className="home-list">
              {publishedGames.map(({ game, teamName }) => (
                <li key={game.id}>
                  <Link href={`/oyun/${game.slug}`}>
                    <PixelMark name={game.slug} className="size-16" />
                    <span className="min-w-0 flex-1"><b>{game.title}</b><small>{[teamName, game.genre, game.engine].filter(Boolean).join(", ")}</small></span>
                    <span className="home-go">Oyna</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {liveWall.length > 0 && (
          <section aria-labelledby="v-medya">
            <h2 id="v-medya">Canlı medya duvarı</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {liveWall.map((m) => (
                <figure key={m.id} className="overflow-hidden">
                  {m.kind === "video"
                    ? <a href={m.imageUrl} target="_blank" rel="noopener noreferrer nofollow" className="flex h-40 w-full items-center justify-center gap-2 underline">Videoyu aç<ExternalLink aria-hidden className="size-4" /></a>
                    // eslint-disable-next-line @next/next/no-img-element -- yüklenen görsel yetkili uçtan gelir
                    : <img src={m.imageUrl} alt={m.caption ?? m.albumTitle} referrerPolicy="no-referrer" className="h-40 w-full object-cover" />}
                  {m.caption && <figcaption className="mt-2 text-muted">{m.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}

        {showcase.faq.length > 0 && (
          <section aria-labelledby="v-faq">
            <h2 id="v-faq">{SHOWCASE_LABELS.faq.plural}</h2>
            <div className="mt-5 border-b border-line">
              {showcase.faq.map((i) => (
                <details key={i.id} className="border-t border-line py-2 text-lg">
                  <summary className="cursor-pointer py-2 font-bold">{i.title}</summary>
                  <p className="mb-2 mt-1 whitespace-pre-line">{i.body}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
