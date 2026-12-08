import IntroSmash from "@/components/landing/IntroSmash";
import Hero from "@/components/landing/Hero";
import InfoBand from "@/components/landing/InfoBand";
import Marquee from "@/components/landing/Marquee";
import Stats from "@/components/landing/Stats";
import PhaseTimeline from "@/components/landing/PhaseTimeline";
import RoleBento from "@/components/landing/RoleBento";
import ArchiveStrip from "@/components/landing/ArchiveStrip";

export default function Home() {
  return (
    <>
      <IntroSmash />
      <main>
        <Hero />
        <InfoBand />
        <Marquee />
        <Stats />
        <PhaseTimeline />
        <RoleBento />
        <ArchiveStrip />
        <footer className="border-t-[3px] border-[var(--border)] bg-band py-10 text-center font-pixel text-on-band">
          BAÜN · Bilgisayar Mühendisliği · İleri İnternet Programlama — GAME OVER? <span className="blink">HAYIR, DEVAM ▶</span>
        </footer>
      </main>
    </>
  );
}
