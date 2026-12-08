import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * 24 kritik kabul testinin (kabul 01..24) test dosyalarında tanımlı olduğunu doğrular (PDF 26).
 * Eksik numara varsa sıfır dışı çıkış koduyla CI'ı durdurur.
 */
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (p.endsWith(".test.ts") || p.endsWith(".spec.ts")) out.push(p);
  }
  return out;
}

const files = [...walk("tests"), ...walk("src")];
const found = new Map<number, string[]>();

for (const f of files) {
  const text = readFileSync(f, "utf8");
  const matches = text.matchAll(/kabul\s+([0-9]{2})(?:\s*(?:&|,|–|-)\s*([0-9]{2}))?/gi);
  for (const m of matches) {
    for (const grp of [m[1], m[2]]) {
      if (!grp) continue;
      const n = Number(grp);
      if (n >= 1 && n <= 24) {
        const arr = found.get(n) ?? [];
        if (!arr.includes(f)) arr.push(f);
        found.set(n, arr);
      }
    }
  }
}

const missing: string[] = [];
for (let i = 1; i <= 24; i++) {
  const tag = String(i).padStart(2, "0");
  if (!found.has(i)) missing.push(tag);
}

if (missing.length > 0) {
  console.error(`Eksik kabul testleri: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`✓ Tüm 24 kabul testi doğrulandı (${files.length} test dosyası tarandı).`);
