import type { CSSProperties } from "react";
import { findCell, pathFrom } from "./pixels";

// 20 sütunluk piksel dinozor (sağa bakar). 'e' = göz.
const BODY = [
  "........##########..",
  "........############",
  "........##e#########",
  "........############",
  "........############",
  "........############",
  "........#######.....",
  "........#######.....",
  "#.......#########...",
  "#.....############..",
  "##....#############.",
  "###..##############.",
  "####################",
  ".###################",
  "..##################",
  "...#################",
  "....################",
  ".....##############.",
  "......############..",
].map((r) => r.padEnd(20, "."));

// Koşu karelerinden biri: sol bacak yerde / sağ bacak havada ve tersi.
const LEG_A = [
  ".......###..###.....",
  ".......###..###.....",
  ".......###..........",
  ".......######.......",
];
const LEG_B = [
  ".......###..###.....",
  ".......###..###.....",
  "............###.....",
  "............######..",
];

const bodyD = pathFrom(BODY);
const legAD = pathFrom(LEG_A);
const legBD = pathFrom(LEG_B);
const eye = findCell(BODY, "e")!;

export type DinoState = "run" | "idle" | "jump";

export default function Dino({
  height = 96, state = "run", className, style,
}: { height?: number; state?: DinoState; className?: string; style?: CSSProperties }) {
  // Bacaklar gövdenin 19. satırından başlar.
  const legs = (d: string, cls: string, paint: "outline" | "fill") => (
    <path
      className={cls}
      transform="translate(0 19)"
      d={d}
      {...(paint === "outline"
        ? { fill: "var(--dino-line)", stroke: "var(--dino-line)", strokeWidth: 2 }
        : { fill: "var(--dino-fill)" })}
    />
  );
  return (
    <svg
      className={`dino ${className ?? ""}`}
      data-state={state}
      width={(height * 24) / 27}
      height={height}
      viewBox="-2 -2 24 27"
      aria-hidden
      style={style}
    >
      <g>
        <path d={bodyD} fill="var(--dino-line)" stroke="var(--dino-line)" strokeWidth={2} />
        {legs(legAD, "legA", "outline")}
        {legs(legBD, "legB", "outline")}
      </g>
      <g>
        <path d={bodyD} fill="var(--dino-fill)" />
        {legs(legAD, "legA", "fill")}
        {legs(legBD, "legB", "fill")}
        <rect x={eye.x} y={eye.y} width={1} height={1} fill="var(--dino-eye)" />
      </g>
    </svg>
  );
}
