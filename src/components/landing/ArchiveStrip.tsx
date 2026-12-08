import { archive } from "@/lib/landing-data";
import Reveal from "./Reveal";

/** Her arşiv kartı kendi etkinlik temasını (hue) korur — gereksinim 18. */
export default function ArchiveStrip() {
  return (
    <section id="arsiv" className="mx-auto max-w-6xl px-6 py-24">
      <Reveal>
        <p className="font-mono text-xs tracking-widest text-accent-3">{"// HIGH SCORE"}</p>
        <h2 className="mt-3 text-4xl font-bold md:text-5xl">Geçmiş jam’ler, kendi renkleriyle.</h2>
      </Reveal>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {archive.map((a, i) => (
          <Reveal key={a.year} delay={i * 0.1}>
            <a
              href={`/arsiv/${a.year}`}
              className="group relative block overflow-hidden rounded-2xl border border-line p-7 transition hover:-translate-y-1.5"
              style={{ background: `linear-gradient(135deg, hsl(${a.hue} 70% 18%), hsl(${(a.hue + 50) % 360} 70% 10%))` }}
            >
              <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-40 blur-2xl transition group-hover:scale-150" style={{ background: `hsl(${a.hue} 90% 60%)` }} />
              <div className="font-mono text-6xl font-bold text-white/90">{a.year}</div>
              <div className="mt-4 text-xl font-bold text-white">{a.name}</div>
              <div className="text-white/70">{a.theme}</div>
              <div className="mt-6 inline-block rounded-full border border-white/25 px-3 py-1 font-mono text-xs text-white/80">
                {a.games} OYUN →
              </div>
            </a>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
