import HeroStage from "./HeroStage";
import type { LandingEvent } from "@/lib/landing-types";

/** Hero metni sunucuda üretilir (SEO/erişilebilirlik); oynanabilir sahne HeroStage'dedir. */
export default function Hero({ event }: { event: LandingEvent | null }) {
  return (
    <HeroStage>
      {event?.deadlineLabel && (
        <p className="rv mb-4 inline-block border-2 border-[var(--border)] bg-surface px-3 py-1 font-mono text-xs font-bold tracking-widest" style={{ ["--d" as string]: "0.1s" }}>
          SON BAŞVURU <span className="text-accent-3">{event.deadlineLabel.toLocaleUpperCase("tr-TR")}</span>
        </p>
      )}
      <p className="rv label" style={{ ["--d" as string]: "0.15s" }}>Balıkesir Üniversitesi</p>
      <h1 className="rv hero-title font-block" style={{ ["--d" as string]: "0.3s" }}>{event?.name ?? "BAUNTEK"}</h1>
      <p className="rv mt-3 font-pixel text-[clamp(1.1rem,2.6vw,1.8rem)] font-medium uppercase tracking-wide text-accent" style={{ ["--d" as string]: "0.4s" }}>
        {event?.kind ?? "Oyun Geliştirme Kampı ve Game Jam"}
      </p>
      <p className="rv mt-4 max-w-[42ch] text-lg" style={{ ["--d" as string]: "0.5s" }}>{event ? event.tagline : "Yeni etkinlik yakında açıklanacak."}</p>
      <div className="rv mt-7 flex flex-wrap items-center gap-4" style={{ ["--d" as string]: "0.7s" }}>
        <a href={event ? `/etkinlik/${event.slug}` : "#surec"} className="px-btn bg-accent px-8 py-3 text-xl text-on-accent">
          BAŞLAT <span className="blink">▶</span>
        </a>
        <a href="#surec" className="px-btn bg-surface px-6 py-3 text-lg">Süreci keşfet</a>
      </div>
    </HeroStage>
  );
}
