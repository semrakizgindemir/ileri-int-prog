import "server-only";
import { env } from "@/lib/env";

export type GithubFetchResult =
  | {
      status: "ok";
      publicRepos: number;
      activeRepos: number;
      accountAgeMonths: number;
      readmeRatio: number;
      topLanguages: string[];
      computedScore: number;
    }
  | { status: "not_found"; errorMessage: string }
  | { status: "error"; errorMessage: string };

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

/**
 * Yıldız/takipçi KULLANMAYAN, manipülasyona dayanıklı GitHub etkinlik skoru (0–100, docs/PLAN/02-dilim-3.3 §7).
 * Metrikler: kendi depo sayısı (w=30, cap=10), son 12 ayda aktif depo (w=30, cap=5),
 * dil çeşitliliği (w=15, cap=4), hesap yaşı ay (w=10, cap=24), ilk 5 depoda README oranı (w=15, cap=1).
 */
export function computeGithubScore(input: {
  ownRepos: number;
  activeRepos: number;
  languageCount: number;
  accountAgeMonths: number;
  readmeRatio: number;
}): number {
  const parts = [
    { w: 30, ratio: Math.min(1, Math.max(0, input.ownRepos) / 10) },
    { w: 30, ratio: Math.min(1, Math.max(0, input.activeRepos) / 5) },
    { w: 15, ratio: Math.min(1, Math.max(0, input.languageCount) / 4) },
    { w: 10, ratio: Math.min(1, Math.max(0, input.accountAgeMonths) / 24) },
    { w: 15, ratio: Math.min(1, Math.max(0, input.readmeRatio)) },
  ];
  const totalW = parts.reduce((s, p) => s + p.w, 0);
  const weighted = parts.reduce((s, p) => s + p.w * p.ratio, 0);
  return Math.max(0, Math.min(100, Math.round((weighted / totalW) * 100)));
}

async function fetchWithRetry(url: string, headers: Record<string, string>, fetchFn: FetchLike, timeoutMs: number): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(url, { headers, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
      if (res.status >= 500 && attempt === 0) continue;
      return res;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("GitHub bağlantı hatası");
}

/**
 * GitHub API'den profil ve repo özetini çeker (başvuru başına ≤ 7 çağrı).
 * Kabul 21: Kesinti, zaman aşımı veya hız sınırı durumunda ASLA hata fırlatmaz; `status: "error"` döner.
 */
export async function fetchGithubProfile(
  username: string,
  opts: { fetchFn?: FetchLike; timeoutMs?: number; token?: string; now?: Date } = {},
): Promise<GithubFetchResult> {
  if (!USERNAME_RE.test(username)) return { status: "error", errorMessage: "Geçersiz kullanıcı adı." };
  const fetchFn = opts.fetchFn ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 5000;
  const token = opts.token ?? env().GITHUB_TOKEN;
  const now = opts.now ?? new Date();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "gamejam-platform",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const userRes = await fetchWithRetry(`https://api.github.com/users/${encodeURIComponent(username)}`, headers, fetchFn, timeoutMs);
    if (userRes.status === 404) return { status: "not_found", errorMessage: "GitHub kullanıcısı bulunamadı." };
    if (!userRes.ok) return { status: "error", errorMessage: `GitHub API HTTP ${userRes.status}` };
    const u = (await userRes.json()) as { created_at?: string; public_repos?: number };
    const createdMs = u.created_at ? Date.parse(u.created_at) : NaN;
    const accountAgeMonths = Number.isFinite(createdMs) ? Math.max(0, Math.floor((now.getTime() - createdMs) / (30 * 86400_000))) : 0;

    let ownRepos = 0;
    let activeRepos = 0;
    let readmeRatio = 0;
    const langCounts = new Map<string, number>();
    const reposRes = await fetchWithRetry(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed`,
      headers,
      fetchFn,
      timeoutMs,
    );
    if (reposRes.ok) {
      const repos = (await reposRes.json()) as Array<{ name?: string; language?: string | null; fork?: boolean; archived?: boolean; pushed_at?: string | null }>;
      if (Array.isArray(repos)) {
        const own = repos.filter((r) => !r.fork && !r.archived);
        ownRepos = own.length;
        const yearAgo = now.getTime() - 365 * 86400_000;
        for (const r of own) {
          if (r.pushed_at && Date.parse(r.pushed_at) >= yearAgo) activeRepos++;
          if (r.language) langCounts.set(r.language, (langCounts.get(r.language) ?? 0) + 1);
        }
        const top5 = own.slice(0, 5).filter((r) => typeof r.name === "string" && r.name.length > 0);
        if (top5.length > 0) {
          let withReadme = 0;
          for (const r of top5) {
            const rm = await fetchWithRetry(
              `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(r.name!)}/readme`,
              headers,
              fetchFn,
              timeoutMs,
            ).catch(() => null);
            if (rm?.ok) withReadme++;
          }
          readmeRatio = withReadme / top5.length;
        }
      }
    }
    const topLanguages = [...langCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l]) => l);
    const computedScore = computeGithubScore({ ownRepos, activeRepos, languageCount: langCounts.size, accountAgeMonths, readmeRatio });
    return { status: "ok", publicRepos: ownRepos, activeRepos, accountAgeMonths, readmeRatio, topLanguages, computedScore };
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 120) : "GitHub erişilemedi";
    return { status: "error", errorMessage: msg };
  }
}
