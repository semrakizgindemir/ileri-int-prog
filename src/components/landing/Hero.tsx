import Link from "next/link";
import RunnerStrip from "./RunnerStrip";
import PalettePicker from "../ui/PalettePicker";
import type { LandingEvent } from "@/lib/landing-types";

export default function Hero({ event, userName }: { event: LandingEvent | null; userName?: string | null }) {
  return (
    <header className="relative isolate min-h-[100svh] overflow-hidden">
      <nav className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-6" aria-label="Ana gezinme">
        <a href="#" className="flex items-center gap-2 font-pixel text-lg font-bold tracking-wider max-sm:text-base">
          <span className="grid h-9 w-9 place-items-center border-[3px] border-[var(--border)] bg-accent text-on-accent">▶</span>
          <span className="max-sm:hidden">BAÜN<span className="text-accent">/JAM</span></span>
        </a>
        <div className="hidden gap-7 text-sm font-medium md:flex">
          <a className="hover:text-accent" href="#surec">Süreç</a>
          <a className="hover:text-accent" href="#roller">Roller</a>
          <Link className="hover:text-accent" href="/arsiv">Arşiv</Link>
        </div>
        <div className="flex items-center gap-3">
          <PalettePicker />
          {userName ? (
            <Link href="/panel" className="px-btn bg-accent px-4 py-2 text-sm text-on-accent">Panel ({userName.split(" ")[0]}) →</Link>
          ) : (
            <Link href="/giris" className="px-btn bg-surface px-4 py-2 text-sm">Giriş</Link>
          )}
        </div>
      </nav>

      <div className="relative z-10 mx-auto max-w-6xl px-6 pt-10 text-center md:pt-14">
        {event?.deadlineLabel && (
          <p className="mb-5 inline-block border-[3px] border-[var(--border)] bg-surface px-4 py-1.5 font-mono text-xs font-bold tracking-widest">
            SON BAŞVURU <span className="text-accent-3">{event.deadlineLabel.toLocaleUpperCase("tr-TR")}</span>
          </p>
        )}
        <h1 className="px-title font-block text-[clamp(2.4rem,10.5vw,7.5rem)] leading-none text-accent">
          {event?.name ?? "BAUNTEK"}
        </h1>
        <p className="mt-4 font-pixel text-[clamp(1.1rem,3.6vw,2.25rem)] font-medium uppercase tracking-wide text-accent-2">
          {event?.kind ?? "Oyun Geliştirme Kampı ve Game Jam"}
        </p>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted">{event ? event.tagline : "Yeni etkinlik yakında açıklanacak."}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a href={event ? `/etkinlik/${event.slug}` : "#surec"} className="px-btn bg-accent px-9 py-3 text-2xl text-on-accent">
            BAŞLAT <span className="blink">▶</span>
          </a>
          <a href="#surec" className="px-btn bg-surface px-6 py-3 text-lg">Süreci keşfet</a>
        </div>
      </div>

      <RunnerStrip />
    </header>
  );
}
