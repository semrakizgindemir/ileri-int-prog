import Link from "next/link";
import Countdown from "@/components/landing/Countdown";
import History from "@/components/landing/History";
import HeroStage from "@/components/landing/HeroStage";
import PixelMark from "@/components/ui/PixelMark";
import { formatDateTR } from "@/lib/datetime";
import { getPublicStages } from "@/modules/events/content-service";
import { getApplicationWindow, getEventProgress, getLandingData } from "@/modules/events/service";
import { areResultsAnnounced } from "@/modules/judging/service";
import { listPublishedGamesForEvent } from "@/modules/submissions/service";

export const dynamic = "force-dynamic"; // içerik veritabanından; derleme anında DB gerekmesin

const day = (d: Date) => formatDateTR(d, { day: "numeric", month: "long", year: "numeric" });

export default async function Home() {
  const { next, events } = await getLandingData();
  const [stages, win, progress, gamesByEvent] = await Promise.all([
    next ? getPublicStages(next.id) : [],
    next ? getApplicationWindow(next.id) : null,
    next ? areResultsAnnounced(next.id).then((done) => getEventProgress(next, done)) : null,
    Promise.all(events.map(async (e) => (await listPublishedGamesForEvent(e.id)).map((g) => ({ ...g, event: e })))),
  ]);
  const games = gamesByEvent.flat().slice(0, 6);
  const starts = (kind: string) => stages.find((s) => s.kind === kind)?.startsAt ?? null;
  const from = (label: string, d: Date | null | undefined) => (d ? `${label} ${day(d)}` : null);
  const dates = [
    from("Son başvuru", next?.applicationDeadline), null, from("Başlangıç", starts("training")),
    from("Başlangıç", starts("competition") ?? next?.startsAt), null, from("Sonuç günü", starts("result")),
  ];
  const upcoming = next?.startsAt && next.startsAt > new Date() ? next.startsAt : null;

  return (
    <main>
      <HeroStage
        phase={progress?.phase ?? 0}
        dates={dates}
        action={next && (win?.open ? { href: `/etkinlik/${next.slug}/basvuru`, label: "Başvur" } : { href: `/etkinlik/${next.slug}`, label: "Etkinliği gör" })}
      />

      {next && (
        <section id="etkinlik" className="home-sec" aria-labelledby="h-etkinlik">
          <div className="home-event">
            <div>
              <h2 id="h-etkinlik">{next.name}</h2>
              {next.kind && <p className="home-kind">{next.kind}</p>}
              {next.tagline && <p className="home-lead">{next.tagline}</p>}
              <Link href={`/etkinlik/${next.slug}`} className="pb mt-7">Takvim, kurallar ve sorular</Link>
            </div>
            <div>
              {upcoming && <Countdown target={upcoming.toISOString()} label="başlangıca kalan" />}
              <dl className="home-dates">
                {next.applicationDeadline && <div><dt>Son başvuru</dt><dd>{day(next.applicationDeadline)}</dd></div>}
                {next.startsAt && <div><dt>Başlangıç</dt><dd>{day(next.startsAt)}</dd></div>}
                {next.endsAt && <div><dt>Bitiş</dt><dd>{day(next.endsAt)}</dd></div>}
              </dl>
            </div>
          </div>
        </section>
      )}

      <section id="oyunlar" className="home-sec" aria-labelledby="h-oyunlar">
        <h2 id="h-oyunlar">Oyunlar</h2>
        {games.length === 0 ? <p className="home-lead">Yayınlanan oyunlar burada oynanacak.</p> : (
          <ul className="home-list">
            {games.map(({ game, teamName, event }) => (
              <li key={game.id}>
                <Link href={`/oyun/${game.slug}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- yüklenen kapak yetkili uçtan gelir */}
                  {game.coverUrl ? <img src={game.coverUrl} alt="" className="size-20 shrink-0 object-cover" /> : <PixelMark name={game.slug} className="size-20" />}
                  <span className="min-w-0 flex-1"><b>{game.title}</b><small>{teamName}, {event.name} {event.year}</small></span>
                  <span className="home-go">Oyna</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="home-sec" aria-labelledby="h-gecmis">
        <h2 id="h-gecmis">Önceki Game Jam&apos;ler</h2>
        <History />
        <Link href="/arsiv" className="pb mt-9">Arşivi aç</Link>
      </section>

      <footer className="home-foot">Balıkesir Üniversitesi, Bilgisayar Mühendisliği</footer>
    </main>
  );
}
