/**
 * Canvas sahnesinin renkleri. CSS token'larıyla (globals.css) aynı değerleri paylaşır;
 * palette.test.ts bu eşleşmeyi doğrular. Açık/eski paletler (poster, retro, night) sahnede Yağmur kullanır.
 */
export type ScenePal = {
  id: "yagmur" | "sis" | "sonbahar";
  bg: string; surface: string; fg: string; muted: string; ember: string; line: string;
  sky: [string, string, string];
  sun: string; sun2: string; fog: string; ground: string; grid: string; tree: string;
  leaf: [string, string, string]; turb: string;
  rain: number; mist: number; leaves: number; trees: "pine" | "round";
};

export const PALS: Record<ScenePal["id"], ScenePal> = {
  yagmur: { id: "yagmur", bg: "#0b1220", surface: "#111d33", fg: "#e9f0fa", muted: "#a8b8d0", ember: "#ffc857", line: "#6f93c4", sky: ["#060b16", "#1a2f52", "#6a88b4"], sun: "#cfe0f5", sun2: "#ffffff", fog: "#7f9cc0", ground: "#0a1424", grid: "#6f93c4", tree: "#4f9aa3", leaf: ["#ffc857", "#d98a3a", "#8f5a2a"], turb: "#c3d1e6", rain: 1.0, mist: 0.55, leaves: 0.25, trees: "pine" },
  sis: { id: "sis", bg: "#0d1a1a", surface: "#14262a", fg: "#e6f1ee", muted: "#a6c2bb", ember: "#f2b84b", line: "#6a9a8e", sky: ["#081212", "#1b3a38", "#7fa89c"], sun: "#f4e3b0", sun2: "#fff6d6", fog: "#a9c2b8", ground: "#0a1616", grid: "#7fb0a0", tree: "#5aa377", leaf: ["#e8b04a", "#c9792b", "#8c4a22"], turb: "#d3dfd8", rain: 0, mist: 0.9, leaves: 0.45, trees: "pine" },
  sonbahar: { id: "sonbahar", bg: "#1c1410", surface: "#2a1e17", fg: "#f4e8da", muted: "#cdb79e", ember: "#e8892d", line: "#a98660", sky: ["#120c09", "#3a2418", "#b0805a"], sun: "#f0c98a", sun2: "#fbe9c4", fog: "#b49a80", ground: "#150e0a", grid: "#c9915a", tree: "#d0762a", leaf: ["#e8892d", "#c24e1c", "#8a3a16"], turb: "#e2d6c4", rain: 0.15, mist: 0.45, leaves: 1.0, trees: "round" },
};

export function scenePal(id: string | null | undefined): ScenePal {
  return id === "sis" ? PALS.sis : id === "sonbahar" ? PALS.sonbahar : PALS.yagmur;
}
