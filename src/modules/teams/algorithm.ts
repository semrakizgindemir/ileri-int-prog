/**
 * Dengeli ve tohumlu (yeniden üretilebilir) takım oluşturma algoritması (docs/PLAN/05-faz5 §5.1; kabul 10).
 * Saf fonksiyon: veritabanına dokunmaz.
 */

export type ParticipantInput = { userId: string; category: "programmer" | "designer" };

export type TeamFormationResult =
  | {
      ok: true;
      teams: Array<{ name: string; members: ParticipantInput[]; programmers: number; designers: number }>;
    }
  | { ok: false; error: string };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function formBalancedTeams(input: {
  members: readonly ParticipantInput[];
  size: number;
  minDesigners: number;
  minProgrammers: number;
  seed: number;
}): TeamFormationResult {
  const N = input.members.length;
  if (N === 0) return { ok: false, error: "Takım oluşturmak için en az bir katılımcı gerekli." };
  if (input.size < 2) return { ok: false, error: "Hedef takım büyüklüğü en az 2 olmalı." };

  const T = Math.max(1, Math.floor(N / input.size));
  const designers = input.members.filter((m) => m.category === "designer");
  const programmers = input.members.filter((m) => m.category === "programmer");

  // Kabul 10: Yetersiz tasarımcı veya programcı varsa tutarsız takım ASLA üretilmez
  if (designers.length < T * input.minDesigners) {
    const maxTeams = input.minDesigners > 0 ? Math.floor(designers.length / input.minDesigners) : T;
    return {
      ok: false,
      error: `Yetersiz tasarımcı: mevcut ${designers.length} tasarımcıyla en fazla ${maxTeams} takım kurulabilir (${T} takım isteniyor). Takım büyüklüğünü artırın veya asgari tasarımcı ayarını azaltın.`,
    };
  }
  if (programmers.length < T * input.minProgrammers) {
    const maxTeams = input.minProgrammers > 0 ? Math.floor(programmers.length / input.minProgrammers) : T;
    return {
      ok: false,
      error: `Yetersiz programcı: mevcut ${programmers.length} programcıyla en fazla ${maxTeams} takım kurulabilir (${T} takım isteniyor).`,
    };
  }

  // Belirlenimli ön sıralama + tohumlu karıştırma
  const rng = mulberry32(input.seed);
  const dPool = shuffle([...designers].sort((a, b) => (a.userId < b.userId ? -1 : 1)), rng);
  const pPool = shuffle([...programmers].sort((a, b) => (a.userId < b.userId ? -1 : 1)), rng);

  const buckets: ParticipantInput[][] = Array.from({ length: T }, () => []);

  // 1) Önce her takıma zorunlu asgari tasarımcı ve programcı yerleştir
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < input.minDesigners; i++) buckets[t]!.push(dPool.pop()!);
    for (let i = 0; i < input.minProgrammers; i++) buckets[t]!.push(pPool.pop()!);
  }

  // 2) Kalanları yılan (snake) sırasıyla dengeli dağıt (boyut farkı ≤ 1)
  const leftovers = [...dPool, ...pPool];
  let idx = 0;
  let dir = 1;
  for (const m of leftovers) {
    buckets[idx]!.push(m);
    if (dir === 1 && idx === T - 1) dir = -1;
    else if (dir === -1 && idx === 0) dir = 1;
    else if (T > 1) idx += dir;
  }

  return {
    ok: true,
    teams: buckets.map((ms, i) => ({
      name: `Takım ${i + 1}`,
      members: ms,
      programmers: ms.filter((x) => x.category === "programmer").length,
      designers: ms.filter((x) => x.category === "designer").length,
    })),
  };
}
