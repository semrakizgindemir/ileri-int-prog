import { marqueeWords } from "@/lib/landing-data";

export default function Marquee() {
  const row = [...marqueeWords, ...marqueeWords];
  return (
    <div className="marquee overflow-hidden border-b-[3px] border-[var(--border)] bg-surface-2 py-4" aria-hidden>
      <div className="marquee-track flex gap-10 font-pixel text-lg tracking-[0.25em] text-fg">
        {row.map((w, i) => (
          <span key={i} className="flex items-center gap-10">
            {w} <span className="text-accent">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
