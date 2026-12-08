/**
 * Sıfır bağımlılıklı, saf TypeScript ISO/IEC 18004 QR Kod üreticisi (Byte modu, ECC-L, Sürüm 1–12).
 * Yoklama QR kodları (imzalı URL) ve sertifika doğrulama QR kodları için taranabilir SVG üretir.
 */

type VersionSpec = {
  version: number;
  size: number;
  dataBytes: number;
  ecPerBlock: number;
  blocks: Array<[count: number, dataWords: number]>;
  align: number[];
};

// ISO/IEC 18004 Tablo 9 (ECC Düzeyi L, Sürüm 1–12; 367 bayta kadar UTF-8 destekler)
const VERSIONS: VersionSpec[] = [
  { version: 1, size: 21, dataBytes: 19, ecPerBlock: 7, blocks: [[1, 19]], align: [] },
  { version: 2, size: 25, dataBytes: 34, ecPerBlock: 10, blocks: [[1, 34]], align: [6, 18] },
  { version: 3, size: 29, dataBytes: 55, ecPerBlock: 15, blocks: [[1, 55]], align: [6, 22] },
  { version: 4, size: 33, dataBytes: 80, ecPerBlock: 20, blocks: [[1, 80]], align: [6, 26] },
  { version: 5, size: 37, dataBytes: 108, ecPerBlock: 26, blocks: [[1, 108]], align: [6, 30] },
  { version: 6, size: 41, dataBytes: 136, ecPerBlock: 18, blocks: [[2, 68]], align: [6, 34] },
  { version: 7, size: 45, dataBytes: 156, ecPerBlock: 20, blocks: [[2, 78]], align: [6, 22, 38] },
  { version: 8, size: 49, dataBytes: 194, ecPerBlock: 24, blocks: [[2, 97]], align: [6, 24, 42] },
  { version: 9, size: 53, dataBytes: 232, ecPerBlock: 30, blocks: [[2, 116]], align: [6, 26, 46] },
  { version: 10, size: 57, dataBytes: 274, ecPerBlock: 18, blocks: [[2, 68], [2, 69]], align: [6, 28, 50] },
  { version: 11, size: 61, dataBytes: 324, ecPerBlock: 20, blocks: [[4, 81]], align: [6, 30, 54] },
  { version: 12, size: 65, dataBytes: 370, ecPerBlock: 24, blocks: [[2, 92], [2, 93]], align: [6, 32, 58] },
];

// GF(256) tabloları (polinom 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]!;
}

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const root = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j] = next[j]! ^ poly[j]!;
      next[j + 1] = next[j + 1]! ^ gfMul(poly[j]!, root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], ecLen: number): number[] {
  const gen = rsGenerator(ecLen);
  const res = new Array<number>(ecLen).fill(0);
  for (const byte of data) {
    const factor = byte ^ res.shift()!;
    res.push(0);
    if (factor !== 0) {
      for (let i = 0; i < ecLen; i++) res[i] = res[i]! ^ gfMul(gen[i + 1]!, factor);
    }
  }
  return res;
}

export function computeFormatBits(mask: number): number {
  const data = (0b01 << 3) | (mask & 7); // ECC-L = 01
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if (rem & (1 << i)) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

export function computeVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if (rem & (1 << i)) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function selectVersion(byteLen: number): VersionSpec {
  for (const v of VERSIONS) {
    const headerBits = 4 + (v.version <= 9 ? 8 : 16);
    if (headerBits + byteLen * 8 <= v.dataBytes * 8) return v;
  }
  throw new Error("QR verisi çok uzun (en fazla 367 bayt).");
}

function encodeDataBytes(bytes: Uint8Array, spec: VersionSpec): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4); // Byte modu
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const capBits = spec.dataBytes * 8;
  const term = Math.min(4, capBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]!;
    out.push(b);
  }
  const pads = [0xec, 0x11];
  let pi = 0;
  while (out.length < spec.dataBytes) out.push(pads[pi++ % 2]!);
  return out;
}

function buildCodewords(data: number[], spec: VersionSpec): number[] {
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const [count, words] of spec.blocks) {
    for (let i = 0; i < count; i++) {
      const slice = data.slice(offset, offset + words);
      offset += words;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
    }
  }
  const result: number[] = [];
  const maxData = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxData; i++) {
    for (const b of dataBlocks) if (i < b.length) result.push(b[i]!);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const b of ecBlocks) result.push(b[i]!);
  }
  return result;
}

const MASK_FNS: Array<(r: number, c: number) => boolean> = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penalty(grid: boolean[][]): number {
  const n = grid.length;
  let score = 0;
  // Kural 1: aynı renk ardışık 5+ modül
  for (let r = 0; r < n; r++) {
    let runH = 1, runV = 1;
    for (let c = 1; c < n; c++) {
      if (grid[r]![c] === grid[r]![c - 1]) runH++;
      else { if (runH >= 5) score += runH - 2; runH = 1; }
      if (grid[c]![r] === grid[c - 1]![r]) runV++;
      else { if (runV >= 5) score += runV - 2; runV = 1; }
    }
    if (runH >= 5) score += runH - 2;
    if (runV >= 5) score += runV - 2;
  }
  // Kural 2: 2x2 bloklar
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r]![c];
      if (v === grid[r]![c + 1] && v === grid[r + 1]![c] && v === grid[r + 1]![c + 1]) score += 3;
    }
  }
  return score;
}

export function encodeQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersion(bytes.length);
  const n = spec.size;
  const codewords = buildCodewords(encodeDataBytes(bytes, spec), spec);

  const isFunc = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const base = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));

  const setFunc = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      isFunc[r]![c] = true;
      base[r]![c] = val;
    }
  };

  // Bulucu desenleri (3 köşe) + ayırıcılar
  const placeFinder = (tr: number, tc: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(tr + dr, tc + dc, dark);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Zamanlama desenleri
  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Hizalama desenleri
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (isFunc[r]![c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Format bilgi alanlarını ayır + sabit koyu modül
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8]![i]) setFunc(8, i, false);
    if (!isFunc[i]![8]) setFunc(i, 8, false);
  }
  for (let i = n - 8; i < n; i++) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(n - 8, 8, true);

  // Sürüm bilgisi (v >= 7)
  if (spec.version >= 7) {
    const vbits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vbits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Veri bitlerini zikzak yerleştir
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r]![c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = Boolean((codewords[bitIdx >>> 3]! >>> (7 - (bitIdx & 7))) & 1);
          bitIdx++;
        }
        base[r]![c] = dark;
      }
    }
  }

  const applyFormat = (g: boolean[][], mask: number) => {
    const fmt = computeFormatBits(mask);
    for (let i = 0; i <= 5; i++) g[8]![i] = Boolean((fmt >>> (14 - i)) & 1);
    g[8]![7] = Boolean((fmt >>> 8) & 1);
    g[8]![8] = Boolean((fmt >>> 7) & 1);
    g[7]![8] = Boolean((fmt >>> 6) & 1);
    for (let i = 9; i < 15; i++) g[14 - i]![8] = Boolean((fmt >>> (14 - i)) & 1);
    for (let i = 0; i < 8; i++) g[8]![n - 1 - i] = Boolean((fmt >>> i) & 1);
    for (let i = 8; i < 15; i++) g[n - 15 + i]![8] = Boolean((fmt >>> i) & 1);
  };

  // En düşük cezalı maskeyi seç (0..7)
  let bestGrid = base;
  let bestPenalty = Infinity;
  for (let m = 0; m < 8; m++) {
    const fn = MASK_FNS[m]!;
    const cand = base.map((row, r) => row.map((v, c) => (isFunc[r]![c] ? v : v !== fn(r, c))));
    applyFormat(cand, m);
    const p = penalty(cand);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestGrid = cand;
    }
  }
  return bestGrid;
}

/** Matristen tek `<path>` ile kompakt, yüksek kontrastlı SVG verisi üretir. */
export function qrToSvgParts(text: string, quietZone = 4): { viewBoxSize: number; path: string } {
  const m = encodeQrMatrix(text);
  const n = m.length;
  let d = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (m[r]![c]) d += `M${c + quietZone} ${r + quietZone}h1v1h-1z`;
    }
  }
  return { viewBoxSize: n + quietZone * 2, path: d };
}
