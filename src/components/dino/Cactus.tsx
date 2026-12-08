import { pathFrom } from "./pixels";

const ROWS = [
  "...##...", "...##...", "#..##..#", "#..##..#", "##.##.##",
  ".######.", "...##...", "...##...", "...##...", "...##...",
];
const d = pathFrom(ROWS);

export default function Cactus({ height = 60 }: { height?: number }) {
  return (
    <svg width={(height * 12) / 14} height={height} viewBox="-2 -2 12 14" aria-hidden>
      <path d={d} fill="var(--cactus)" stroke="var(--cactus)" strokeWidth={0.6} />
    </svg>
  );
}
