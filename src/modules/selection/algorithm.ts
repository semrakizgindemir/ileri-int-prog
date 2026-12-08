/**
 * Sınıf-adil sıralama ve yerleştirme algoritması (docs/PLAN/02-dilim-3.3-secim.md §5).
 * Saf fonksiyon: veritabanına dokunmaz, tam belirlenimlidir.
 *
 * Eşit bölüşüm (1-α)/K ile orantılı bölüşümü (α·n_g/N) harmanlar; tavanı aşan sınıfları
 * sabitleyip kalan koltukları en büyük artık (largest remainder) yöntemiyle dağıtır.
 * Aynı sınıf içinde daha düşük puanlı bir aday asla daha yüksek puanlının önüne geçemez.
 */

export type ClassBucket = 1 | 2 | 3 | 4 | 5;

export function toClassBucket(grade: number): ClassBucket {
  if (grade <= 1) return 1;
  if (grade === 2) return 2;
  if (grade === 3) return 3;
  if (grade === 4) return 4;
  return 5;
}

export type FairCandidate = {
  id: string;
  bucket: ClassBucket;
  total: number;
  gpa: number;
  createdAtMs: number;
};

/** Tam belirlenimli sıra anahtarı: total ↓, gpa ↓, createdAt ↑, id ↑ */
export function compareFairCandidates(a: FairCandidate, b: FairCandidate): number {
  if (b.total !== a.total) return b.total - a.total;
  if (b.gpa !== a.gpa) return b.gpa - a.gpa;
  if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Kova başına koltuk dağıtımı `allocate(counts, Q, alpha)`.
 * @param counts Kova → uygun aday sayısı
 * @param quota Toplam dağıtılacak koltuk (Q)
 * @param alpha Karışım oranı α ∈ [0, 1] (0 = eşit, 0.5 = karma, 1 = saf orantılı)
 * @param bucketBestScore Artık eşitliğinde tie-break için kovadaki en iyi adayın puanı
 */
export function allocateSeats(
  counts: ReadonlyMap<ClassBucket, number>,
  quota: number,
  alpha: number,
  bucketBestScore: ReadonlyMap<ClassBucket, number> = new Map(),
): Map<ClassBucket, number> {
  const result = new Map<ClassBucket, number>();
  const active: ClassBucket[] = [];
  let totalCandidates = 0;

  for (const [b, n] of counts.entries()) {
    result.set(b, 0);
    if (n > 0) {
      active.push(b);
      totalCandidates += n;
    }
  }
  active.sort((a, b) => a - b);

  if (quota <= 0 || totalCandidates === 0) return result;
  if (totalCandidates <= quota) {
    for (const b of active) result.set(b, counts.get(b) ?? 0);
    return result;
  }

  const a = Math.max(0, Math.min(1, alpha));
  let remainingQ = quota;
  let pool = [...active];

  // Tavanı aşan (t_g >= n_g) sınıfları sabitleyip yeniden hesapla
  let targets = new Map<ClassBucket, number>();
  while (pool.length > 0 && remainingQ > 0) {
    const N = pool.reduce((s, b) => s + (counts.get(b) ?? 0), 0);
    const K = pool.length;
    targets = new Map();
    const capped: ClassBucket[] = [];

    for (const b of pool) {
      const n = counts.get(b) ?? 0;
      const w = a * (n / N) + (1 - a) / K;
      const t = remainingQ * w;
      targets.set(b, t);
      if (t >= n - 1e-12) capped.push(b);
    }

    if (capped.length === 0) break;
    for (const b of capped) {
      const n = counts.get(b) ?? 0;
      result.set(b, n);
      remainingQ -= n;
    }
    pool = pool.filter((b) => !capped.includes(b));
  }

  if (pool.length === 0 || remainingQ <= 0) return result;

  // Taban atamaları
  let assigned = 0;
  const remainders: Array<{ bucket: ClassBucket; rem: number; best: number }> = [];
  for (const b of pool) {
    const t = targets.get(b) ?? 0;
    const fl = Math.min(counts.get(b) ?? 0, Math.floor(t + 1e-12));
    result.set(b, fl);
    assigned += fl;
    remainders.push({ bucket: b, rem: t - fl, best: bucketBestScore.get(b) ?? 0 });
  }

  // Kalan koltuklar en büyük artık yöntemiyle (eşitlikte en iyi puan, sonra küçük kova)
  let leftover = remainingQ - assigned;
  remainders.sort((x, y) => {
    if (Math.abs(y.rem - x.rem) > 1e-12) return y.rem - x.rem;
    if (y.best !== x.best) return y.best - x.best;
    return x.bucket - y.bucket;
  });

  for (const r of remainders) {
    if (leftover <= 0) break;
    const cur = result.get(r.bucket) ?? 0;
    const cap = counts.get(r.bucket) ?? 0;
    if (cur < cap) {
      result.set(r.bucket, cur + 1);
      leftover--;
    }
  }

  return result;
}

export type BucketFairnessRow = {
  bucket: ClassBucket;
  eligible: number;
  seats: number;
  selected: number;
  lastSelectedScore: number | null;
  firstUnselectedScore: number | null;
};

export type FairPlacementResult = {
  asil: Array<FairCandidate & { rank: number }>;
  yedek: Array<FairCandidate & { waitlistRank: number }>;
  secilmedi: FairCandidate[];
  seatAllocation: Map<ClassBucket, number>;
  fairnessReport: BucketFairnessRow[];
};

/**
 * Uygun adayları sınıf-adil kurala göre Asil / Yedek / Seçilmedi olarak yerleştirir.
 */
export function placeFairCandidates(
  eligibleCandidates: readonly FairCandidate[],
  opts: { quota: number; waitlistSize: number; alpha: number },
): FairPlacementResult {
  const byBucket = new Map<ClassBucket, FairCandidate[]>();
  const counts = new Map<ClassBucket, number>();
  const bestScore = new Map<ClassBucket, number>();

  for (const c of eligibleCandidates) {
    const arr = byBucket.get(c.bucket) ?? [];
    arr.push(c);
    byBucket.set(c.bucket, arr);
  }

  for (const [b, arr] of byBucket.entries()) {
    arr.sort(compareFairCandidates);
    counts.set(b, arr.length);
    if (arr.length > 0) bestScore.set(b, arr[0]!.total);
  }

  const seats = allocateSeats(counts, opts.quota, opts.alpha, bestScore);
  const asilRaw: FairCandidate[] = [];
  const rest: FairCandidate[] = [];
  const fairnessReport: BucketFairnessRow[] = [];

  for (const b of ([1, 2, 3, 4, 5] as const)) {
    const arr = byBucket.get(b) ?? [];
    const s = seats.get(b) ?? 0;
    if (arr.length === 0 && s === 0) continue;
    const picked = arr.slice(0, s);
    const unpicked = arr.slice(s);
    asilRaw.push(...picked);
    rest.push(...unpicked);
    fairnessReport.push({
      bucket: b,
      eligible: arr.length,
      seats: s,
      selected: picked.length,
      lastSelectedScore: picked.length > 0 ? picked[picked.length - 1]!.total : null,
      firstUnselectedScore: unpicked.length > 0 ? unpicked[0]!.total : null,
    });
  }

  asilRaw.sort(compareFairCandidates);
  const asil = asilRaw.map((c, idx) => ({ ...c, rank: idx + 1 }));

  // Yedek yerleştirme: kalan uygun adaylar üzerinde aynı sınıf-adil dağıtım, ardından global sıra
  const restByBucket = new Map<ClassBucket, FairCandidate[]>();
  const restCounts = new Map<ClassBucket, number>();
  const restBest = new Map<ClassBucket, number>();
  for (const c of rest) {
    const arr = restByBucket.get(c.bucket) ?? [];
    arr.push(c);
    restByBucket.set(c.bucket, arr);
  }
  for (const [b, arr] of restByBucket.entries()) {
    arr.sort(compareFairCandidates);
    restCounts.set(b, arr.length);
    if (arr.length > 0) restBest.set(b, arr[0]!.total);
  }

  const waitSeats = allocateSeats(restCounts, opts.waitlistSize, opts.alpha, restBest);
  const yedekRaw: FairCandidate[] = [];
  const secilmedi: FairCandidate[] = [];
  for (const [b, arr] of restByBucket.entries()) {
    const ws = waitSeats.get(b) ?? 0;
    yedekRaw.push(...arr.slice(0, ws));
    secilmedi.push(...arr.slice(ws));
  }

  yedekRaw.sort(compareFairCandidates);
  secilmedi.sort(compareFairCandidates);
  const yedek = yedekRaw.map((c, idx) => ({ ...c, waitlistRank: idx + 1 }));

  return { asil, yedek, secilmedi, seatAllocation: seats, fairnessReport };
}
