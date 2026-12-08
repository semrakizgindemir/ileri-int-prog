import IntroSmash from "@/components/landing/IntroSmash";
import Hero from "@/components/landing/Hero";
import InfoBand from "@/components/landing/InfoBand";
import Marquee from "@/components/landing/Marquee";
import Stats from "@/components/landing/Stats";
import PhaseTimeline from "@/components/landing/PhaseTimeline";
import RoleBento from "@/components/landing/RoleBento";
import ArchiveStrip from "@/components/landing/ArchiveStrip";
import { formatDateTR } from "@/lib/datetime";
import type { LandingEvent } from "@/lib/landing-types";
import { getLandingData } from "@/modules/events/service";
import { getCurrentUser } from "@/modules/identity/context";

export const dynamic = "force-dynamic"; // içerik veritabanından; derleme anında DB gerekmesin

const hueOf = (slug: string) => [...slug].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export default async function Home() {
  const [{ next, archive, stats }, session] = await Promise.all([getLandingData(), getCurrentUser()]);
  const event: LandingEvent | null = next && {
    slug: next.slug, name: next.name, kind: next.kind, tagline: next.tagline,
    deadlineLabel: next.applicationDeadline ? formatDateTR(next.applicationDeadline) : null,
    startsAtIso: next.startsAt?.toISOString() ?? null,
  };
  return (
    <>
      <IntroSmash />
      <main>
        <Hero event={event} userName={session?.user.fullName ?? null} />
        <InfoBand event={event} />
        <Marquee />
        <Stats stats={stats} />
        <PhaseTimeline />
        <RoleBento />
        <ArchiveStrip archive={archive.map((a) => ({ slug: a.slug, year: a.year, name: a.name, tagline: a.tagline, hue: hueOf(a.slug) }))} />
        <footer className="border-t-[3px] border-[var(--border)] bg-band py-10 text-center font-pixel text-on-band">
          BAÜN · Bilgisayar Mühendisliği · İleri İnternet Programlama — GAME OVER? <span className="blink">HAYIR, DEVAM ▶</span>
        </footer>
      </main>
    </>
  );
}
