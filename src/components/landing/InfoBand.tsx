import Countdown from "./Countdown";
import type { LandingEvent } from "@/lib/landing-types";

/** Afişin alt bandı: son başvuru + etkinliğe geri sayım. Veri etkinlikten gelir; etkinlik yoksa bant görünmez. */
export default function InfoBand({ event }: { event: LandingEvent | null }) {
  if (!event?.startsAtIso) return null;
  return (
    <section className="border-y-[3px] border-[var(--border)] bg-band text-on-band" aria-label="Etkinlik bilgisi">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8 px-6 py-8">
        {event.deadlineLabel && (
          <div>
            <div className="font-pixel text-lg tracking-widest opacity-80">SON BAŞVURU</div>
            <div className="font-mono text-3xl font-bold sm:text-5xl">{event.deadlineLabel.toLocaleUpperCase("tr-TR")}</div>
          </div>
        )}
        <div>
          <p className="mb-3 font-mono text-xs tracking-widest opacity-80">ETKİNLİK BAŞLANGICINA</p>
          <Countdown target={event.startsAtIso} />
        </div>
      </div>
    </section>
  );
}
