import { hsh } from "@/lib/pixel/util";

const seedOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/** Görseli olmayan oyun ve takım için addan türeyen simetrik piksel işaret: aynı ad her yerde aynı işareti alır. */
export default function PixelMark({ name, className = "size-14" }: { name: string; className?: string }) {
  const seed = seedOf(name), cells: Array<[number, number, boolean]> = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const v = hsh(y * 4 + x, seed);
    if (v < 0.52) cells.push([x, y, v < 0.12], [7 - x, y, v < 0.12]);
  }
  return (
    <svg viewBox="-1 -1 10 10" className={`${className} shrink-0 bg-surface-2`} shapeRendering="crispEdges" aria-hidden="true">
      {cells.map(([x, y, hot]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={hot ? "var(--accent)" : "var(--accent-2)"} />)}
    </svg>
  );
}
