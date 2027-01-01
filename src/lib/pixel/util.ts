/** Piksel sahne yardımcıları: tohumlu rastgele, hash gürültüsü, renk karışımı. */
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (k: number) => { const x = clamp(k); return x * x * (3 - 2 * x); };

function hex2rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
/** İki hex rengi karıştırır; her zaman #rrggbb döner. */
export function mix(a: string, b: string, t: number): string {
  const A = hex2rgb(a), B = hex2rgb(b);
  return "#" + [0, 1, 2].map((i) => Math.round(lerp(A[i]!, B[i]!, t)).toString(16).padStart(2, "0")).join("");
}

/** mulberry32 — aynı tohum her zaman aynı diziyi üretir. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** (n, seed) → [0,1) kararlı gürültü; kayan manzaralarda sütun başına değer üretir. */
export function hsh(n: number, s: number): number {
  let x = Math.imul((n | 0) ^ Math.imul(s | 0, 0x9e3779b1), 0x45d9f3b);
  x ^= x >>> 16;
  x = Math.imul(x, 0x45d9f3b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export const pad5 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(5, "0");

/** İki kare arası saniye. Tarayıcının kare damgası performance.now()'dan birkaç ms geride olabilir: süre asla eksiye düşmez. */
export const elapsed = (now: number, last: number) => Math.max(0, now - last) / 1000;
