/**
 * Canvas sahnesinin renkleri. CSS token'larıyla (globals.css) aynı değerleri paylaşır;
 * palette.test.ts bu eşleşmeyi doğrular. Açık/eski paletler (poster, retro, night) sahnede Yağmur kullanır.
 */
export type ScenePal = {
  id: "yagmur" | "sis" | "sonbahar" | "yaz";
  bg: string; surface: string; fg: string; muted: string; ember: string; line: string;
  sky: [string, string, string];
  sun: string; sun2: string; fog: string; ground: string; grid: string; tree: string;
  leaf: [string, string, string];
  rain: number; mist: number; leaves: number; trees: "pine" | "round" | "maple" | "flower";
  /** Dinozor ve engellerin dış çizgisi. */
  ink: string;
  /** Yalnızca gündüz sahnesi: dağ, deniz, yeşil tepe, buğday, zeytin. */
  day?: { far: string; sea: string; hill: string; wheat: string; olive: string };
};

export const PALS: Record<ScenePal["id"], ScenePal> = {
  yagmur: { id: "yagmur", bg: "#0b1220", surface: "#111d33", fg: "#e9f0fa", muted: "#a8b8d0", ember: "#ffc857", line: "#6f93c4", sky: ["#060b16", "#1a2f52", "#6a88b4"], sun: "#cfe0f5", sun2: "#ffffff", fog: "#7f9cc0", ground: "#0a1424", grid: "#6f93c4", tree: "#4f9aa3", leaf: ["#ffc857", "#d98a3a", "#8f5a2a"], rain: 1.0, mist: 0.55, leaves: 0.7, trees: "maple", ink: "#060912" },
  sis: { id: "sis", bg: "#0d1a1a", surface: "#14262a", fg: "#e6f1ee", muted: "#a6c2bb", ember: "#f2b84b", line: "#6a9a8e", sky: ["#081212", "#1b3a38", "#7fa89c"], sun: "#f4e3b0", sun2: "#fff6d6", fog: "#a9c2b8", ground: "#0a1616", grid: "#7fb0a0", tree: "#5aa377", leaf: ["#e8b04a", "#c9792b", "#8c4a22"], rain: 0, mist: 0.9, leaves: 0.45, trees: "pine", ink: "#070d0d" },
  sonbahar: { id: "sonbahar", bg: "#1c1410", surface: "#2a1e17", fg: "#f4e8da", muted: "#cdb79e", ember: "#e8892d", line: "#a98660", sky: ["#120c09", "#3a2418", "#b0805a"], sun: "#f0c98a", sun2: "#fbe9c4", fog: "#b49a80", ground: "#150e0a", grid: "#c9915a", tree: "#d0762a", leaf: ["#e8892d", "#c24e1c", "#8a3a16"], rain: 0.15, mist: 0.45, leaves: 1.0, trees: "round", ink: "#0e0a08" },
  yaz: {
    id: "yaz", bg: "#fbf5e6", surface: "#fffdf7", fg: "#14294a", muted: "#55607a", ember: "#ffc43d", line: "#b98f4e",
    sky: ["#8ccbe8", "#cfe8e2", "#ffe2a6"], sun: "#ffd257", sun2: "#fff6cf", fog: "#f4ead0", ground: "#e6c488", grid: "#b98f4e", tree: "#6fa544",
    leaf: ["#ffffff", "#fff3c9", "#ffe08a"], rain: 0, mist: 0, leaves: 0.3, trees: "flower", ink: "#14294a",
    day: { far: "#6d9bb3", sea: "#3fa3bb", hill: "#9cc064", wheat: "#efc75e", olive: "#5d8a4a" },
  },
};

/** light: açık mod. Koyu paletlerin hepsi gündüz aynı yaz sabahına döner. */
export function scenePal(id: string | null | undefined, light = false): ScenePal {
  if (light) return PALS.yaz;
  return id === "sis" ? PALS.sis : id === "sonbahar" ? PALS.sonbahar : PALS.yagmur;
}
