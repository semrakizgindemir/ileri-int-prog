import Hero from "@/components/landing/Hero";
import Marquee from "@/components/landing/Marquee";
import Stats from "@/components/landing/Stats";
import PhaseTimeline from "@/components/landing/PhaseTimeline";
import RoleBento from "@/components/landing/RoleBento";
import ArchiveStrip from "@/components/landing/ArchiveStrip";

export default function Home() {
  return (
    <main>
      <Hero />
      <Marquee />
      <Stats />
      <PhaseTimeline />
      <RoleBento />
      <ArchiveStrip />
      <footer className="border-t border-line py-10 text-center font-mono text-xs text-muted">
        BAÜN · Bilgisayar Mühendisliği · İleri İnternet Programlama — GAME OVER? <span className="text-accent">HAYIR, CONTINUE ▶</span>
      </footer>
    </main>
  );
}
