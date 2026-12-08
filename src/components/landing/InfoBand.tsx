import Countdown from "./Countdown";
import { nextEvent } from "@/lib/landing-data";

/** Afişin alt bandı: son başvuru + etkinliğe geri sayım. */
export default function InfoBand() {
  return (
    <section className="border-y-[3px] border-[var(--border)] bg-band text-on-band" aria-label="Etkinlik bilgisi">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8 px-6 py-8">
        <div>
          <div className="font-pixel text-lg tracking-widest opacity-80">SON BAŞVURU</div>
          <div className="font-mono text-5xl font-bold">{nextEvent.deadline.toUpperCase()}</div>
        </div>
        <div>
          <p className="mb-3 font-mono text-xs tracking-widest opacity-80">GAME JAM BAŞLANGICINA</p>
          <Countdown target={nextEvent.startsAt} />
        </div>
      </div>
    </section>
  );
}
