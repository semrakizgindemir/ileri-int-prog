import type { ReactNode } from "react";
import Countdown from "@/components/landing/Countdown";
import SceneStrip, { type StripFlag } from "@/components/panel/SceneStrip";
import { PHASES } from "@/modules/events/progress";

export type Clock = { at: Date; label: string } | null;

/** "Şimdi" ekranının başı: tek cümlelik sıradaki iş, kalan süre ve altında sahne. */
export function Lead({ title, note, clock, children }: { title: ReactNode; note?: ReactNode; clock?: Clock; children?: ReactNode }) {
  return (
    <div className="lead">
      <header>
        <div>
          <h1 className="page-title">{title}</h1>
          {note && <p>{note}</p>}
        </div>
        {clock && <Countdown target={clock.at.toISOString()} label={clock.label} />}
      </header>
      {children}
    </div>
  );
}

/** Gösterilecek takım, iş ya da oyun yokken sahne etkinliğin aşamasını anlatır. */
export function PhaseStrip({ phase }: { phase: number }) {
  const flags: StripFlag[] = PHASES.map((label, i) => ({ label, on: i <= phase }));
  return <SceneStrip weather={phase} flags={flags} at={phase} label={`Sürecin altı aşaması. Etkinlik ${PHASES[phase]} aşamasında.`} />;
}
