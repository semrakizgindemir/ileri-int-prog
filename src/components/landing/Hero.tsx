import PixelField from "./PixelField";
import Countdown from "./Countdown";
import ThemeToggle from "../ui/ThemeToggle";
import { nextEvent } from "@/lib/landing-data";

export default function Hero() {
  return (
    <header className="relative isolate overflow-hidden">
      <div className="pixel-grid absolute inset-0 -z-20" />
      <div className="absolute -top-40 left-1/2 -z-10 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-accent/20 blur-[120px]" />
      <div className="absolute -right-32 top-40 -z-10 h-80 w-80 rounded-full bg-accent-2/20 blur-[110px]" />
      <div className="absolute inset-0 -z-10"><PixelField /></div>

      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5" aria-label="Ana gezinme">
        <a href="#" className="flex items-center gap-2 font-mono text-sm font-bold tracking-wider">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-accent text-bg">▶</span>
          BAÜN<span className="text-accent">/JAM</span>
        </a>
        <div className="hidden gap-7 text-sm text-muted md:flex">
          <a className="hover:text-fg" href="#surec">Süreç</a>
          <a className="hover:text-fg" href="#roller">Roller</a>
          <a className="hover:text-fg" href="#arsiv">Arşiv</a>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <a href="/giris" className="rounded-lg border border-line px-4 py-2 text-sm font-medium transition hover:border-accent hover:text-accent">
            Giriş
          </a>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-6 pb-28 pt-16 md:pt-24">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-4 py-1.5 font-mono text-xs text-muted backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-accent shadow-[var(--glow)]" />
          BAŞVURULAR AÇIK <span className="blink text-accent">_</span>
        </p>

        <h1 className="max-w-4xl text-5xl font-bold leading-[1.02] tracking-tight md:text-8xl">
          <span className="glitch" data-text="Oyunu">Oyunu</span>{" "}
          <span className="bg-gradient-to-r from-accent via-accent-3 to-accent-2 bg-clip-text text-transparent">
            birlikte
          </span>{" "}
          kodla.
        </h1>

        <p className="mt-6 max-w-xl text-lg text-muted">
          {nextEvent.tagline} Balıkesir Üniversitesi oyun geliştirme kampı ve Game Jam’i;
          başvurudan arşive tek platformda.
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <a href="/basvuru" className="group relative rounded-xl bg-accent px-7 py-3.5 font-bold text-bg shadow-[var(--glow)] transition hover:-translate-y-0.5">
            Başvur <span className="inline-block transition group-hover:translate-x-1">→</span>
          </a>
          <a href="#surec" className="rounded-xl border border-line px-7 py-3.5 font-medium transition hover:border-accent hover:text-accent">
            Süreci keşfet
          </a>
        </div>

        <div className="mt-14">
          <p className="mb-3 font-mono text-xs tracking-widest text-muted">{nextEvent.name.toUpperCase()} · BAŞLANGICA</p>
          <Countdown target={nextEvent.startsAt} />
        </div>
      </div>
    </header>
  );
}
