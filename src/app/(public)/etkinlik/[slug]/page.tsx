import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageIntro from "@/components/landing/PageIntro";
import Countdown from "@/components/landing/Countdown";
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
    <div data-palette={theme.palette} className="min-h-screen bg-[var(--bg)] bg-cover bg-fixed text-[var(--fg)]" style={theme.backgroundUrl ? { backgroundImage: `url("${encodeURI(theme.backgroundUrl)}")` } : undefined}>
      {e.status === "draft" && <p role="status" className="bg-band py-2 text-center font-mono text-sm font-bold text-on-band">TASLAK ÖNİZLEME — yalnızca yöneticiler görür</p>}
      {theme.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- dış https görseli; yönetici girer, yalnızca https kabul edilir
        <img src={theme.coverUrl} alt="" referrerPolicy="no-referrer" className="h-48 w-full border-b-[3px] border-[var(--border)] object-cover md:h-72" />
      )}
      <PageIntro palette={theme.palette} />
      <main className={`mx-auto max-w-4xl px-6 py-12 ${compact ? "text-left" : "text-center"}`}>
        <div className={`flex items-center gap-4 ${compact ? "" : "justify-center"}`}>
          <Link href="/" className="text-sm font-medium underline underline-offset-4">← Ana sayfa</Link>
        </div>
        {theme.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- bkz. yukarı
          <img src={theme.logoUrl} alt={`${e.name} logosu`} referrerPolicy="no-referrer" className={`mt-6 h-20 w-auto ${compact ? "" : "mx-auto"}`} />
        )}
        <h1 className={`mt-6 text-accent ${FONT[theme.font as keyof typeof FONT] ?? "font-pixel"} ${compact ? "text-4xl md:text-5xl" : "text-5xl md:text-7xl"} font-bold`}>
          {theme.heroTitle ?? e.name}
        </h1>
        {e.kind && <p className="mt-3 font-pixel text-2xl text-accent-2">{e.kind}</p>}
        {e.tagline && <p className={`mt-4 max-w-2xl text-lg text-muted ${compact ? "" : "mx-auto"}`}>{e.tagline}</p>}

        <dl className={`mt-8 grid gap-4 text-left sm:grid-cols-3`}>
          {e.applicationDeadline && <div className="px-card p-4"><dt className="font-mono text-xs text-muted">SON BAŞVURU</dt><dd className="mt-1 font-bold">{formatDateTR(e.applicationDeadline, longDate)}</dd></div>}
          {e.startsAt && <div className="px-card p-4"><dt className="font-mono text-xs text-muted">BAŞLANGIÇ</dt><dd className="mt-1 font-bold">{formatDateTR(e.startsAt, longDate)}</dd></div>}
          {e.endsAt && <div className="px-card p-4"><dt className="font-mono text-xs text-muted">BİTİŞ</dt><dd className="mt-1 font-bold">{formatDateTR(e.endsAt, longDate)}</dd></div>}
        </dl>

        {e.status === "published" && e.startsAt && e.startsAt > new Date() && (
          <div className={`mt-8 flex ${compact ? "" : "justify-center"}`}><Countdown target={e.startsAt.toISOString()} /></div>
        )}
        <div className={`mt-8 flex flex-wrap items-center gap-3 ${compact ? "" : "justify-center"}`}>
          {win.open && (
            <Link href={`/etkinlik/${e.slug}/basvuru`} className="px-btn bg-accent px-9 py-3 text-2xl text-on-accent">BAŞVUR <span className="blink">▶</span></Link>
          )}
          {hasPanelAccess && (
            <Link href={`/panel/etkinlik/${e.slug}`} className="px-btn bg-surface px-5 py-3 text-sm">Etkinlik paneline git →</Link>
          )}
          {publicResults && (
            <Link href={`/etkinlik/${e.slug}/sonuclar`} className="px-btn bg-surface px-5 py-3 text-sm">Sonuçları gör ★</Link>
          )}
        </div>
        {e.status === "archived" && <p className="mt-8 inline-block border-[3px] border-[var(--border)] bg-surface px-4 py-2 font-mono text-sm font-bold">ARŞİV — etkinlik tamamlandı</p>}

        {stages.length > 0 && (
          <section className="mt-12 text-left" aria-labelledby="asamalar">
            <h2 id="asamalar" className="mb-4 font-pixel text-2xl font-bold">Takvim</h2>
            <ol className="grid gap-3 sm:grid-cols-2">
              {stages.map((s) => (
                <li key={s.kind} className="px-card p-4">
                  <div className="font-pixel text-lg font-bold">{STAGE_LABELS[s.kind]}</div>
                  <div className="mt-1 font-mono text-sm text-muted">
                    {s.startsAt ? formatDateTR(s.startsAt, longDate) : "—"}{s.endsAt && <> → {formatDateTR(s.endsAt, longDate)}</>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {e.description && <section className="mt-12 text-left"><h2 className="mb-3 font-pixel text-2xl font-bold">Hakkında</h2><p className="whitespace-pre-line text-lg">{e.description}</p></section>}
        {(e.location || e.contact) && (
          <dl className="mt-10 space-y-1 text-left">
            {e.location && <div className="flex gap-2"><dt className="font-semibold">Konum:</dt><dd>{e.location}</dd></div>}
            {e.contact && <div className="flex gap-2"><dt className="font-semibold">İletişim:</dt><dd>{e.contact}</dd></div>}
          </dl>
        )}
        {e.rules && <section className="mt-10 text-left"><h2 className="mb-3 font-pixel text-2xl font-bold">Kurallar</h2><p className="whitespace-pre-line">{e.rules}</p></section>}

        {(["organizer", "instructor"] as const).map((k) => showcase[k].length > 0 && (
          <section key={k} className="mt-12 text-left" aria-labelledby={`v-${k}`}>
            <h2 id={`v-${k}`} className="mb-4 font-pixel text-2xl font-bold">{SHOWCASE_LABELS[k].plural}</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {showcase[k].map((i) => (
                <li key={i.id} className="px-card flex gap-4 p-4">
                  {i.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- dış https görseli (yalnızca https kabul edilir)
                    <img src={i.imageUrl} alt="" referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 border-[3px] border-[var(--border)] object-cover" />
                  )}
                  <div><div className="font-bold">{i.title}</div>{i.body && <p className="mt-1 whitespace-pre-line text-sm text-muted">{i.body}</p>}</div>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {showcase.sponsor.length > 0 && (
          <section className="mt-12 text-left" aria-labelledby="v-sponsor">
            <h2 id="v-sponsor" className="mb-4 font-pixel text-2xl font-bold">{SHOWCASE_LABELS.sponsor.plural}</h2>
            <ul className="flex flex-wrap gap-4">
              {showcase.sponsor.map((i) => {
                const inner = (
                  <>
                    {i.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- dış https görseli (yalnızca https kabul edilir)
                      <img src={i.imageUrl} alt="" referrerPolicy="no-referrer" className="mx-auto mb-2 h-12 w-auto" />
                    )}
                    <span className="font-bold">{i.title}</span>
                  </>
                );
                return (
                  <li key={i.id} className="px-card px-card-hover min-w-40 p-4 text-center">
                    {i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer nofollow">{inner}</a> : inner}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {publishedGames.length > 0 && (
          <section className="mt-12 text-left" aria-labelledby="v-oyunlar">
            <h2 id="v-oyunlar" className="mb-4 font-pixel text-2xl font-bold">Yayınlanan oyunlar ({publishedGames.length})</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {publishedGames.map(({ game, teamName }) => (
                <li key={game.id}>
                  <Link href={`/oyun/${game.slug}`} className="px-card px-card-hover block p-4">
                    <div className="font-bold">{game.title}</div>
                    <div className="mt-1 font-mono text-xs text-muted">
                      {teamName}{game.genre ? ` · ${game.genre}` : ""}{game.engine ? ` · ${game.engine}` : ""}
                    </div>
                    <div className="mt-2 text-xs font-bold underline">Tarayıcıda oyna ▶</div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {liveWall.length > 0 && (
          <section className="mt-12 text-left" aria-labelledby="v-medya">
            <h2 id="v-medya" className="mb-4 font-pixel text-2xl font-bold">Canlı medya duvarı</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {liveWall.map((m) => (
                <figure key={m.id} className="px-card overflow-hidden p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.kind === "video"
                    ? <a href={m.imageUrl} target="_blank" rel="noopener noreferrer nofollow" className="flex h-40 w-full items-center justify-center underline">Videoyu aç ↗</a>
                    : <img src={m.imageUrl} alt={m.caption ?? m.albumTitle} referrerPolicy="no-referrer" className="h-40 w-full object-cover" />}
                  {m.caption && <figcaption className="mt-2 px-1 text-xs text-muted">{m.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}

        {showcase.faq.length > 0 && (
          <section className="mt-12 text-left" aria-labelledby="v-faq">
            <h2 id="v-faq" className="mb-4 font-pixel text-2xl font-bold">{SHOWCASE_LABELS.faq.plural}</h2>
            <div className="space-y-3">
              {showcase.faq.map((i) => (
                <details key={i.id} className="px-card p-4">
                  <summary className="cursor-pointer font-bold">{i.title}</summary>
                  <p className="mt-3 whitespace-pre-line">{i.body}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
