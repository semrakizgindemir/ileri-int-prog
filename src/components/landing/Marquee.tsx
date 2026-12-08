import { marqueeWords } from "@/lib/landing-data";

export default function Marquee() {
  const row = [...marqueeWords, ...marqueeWords];
  return (
    <div className="marquee overflow-hidden border-y border-line bg-surface/50 py-4" aria-hidden>
      <div className="marquee-track flex gap-10 font-mono text-sm tracking-[0.25em] text-muted">
        {row.map((w, i) => (
          <span key={i} className="flex items-center gap-10">
            {w} <span className="text-accent-2">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
