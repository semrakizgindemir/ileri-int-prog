import "server-only";
import { env } from "@/lib/env";

export type GithubFetchResult =
  | { status: "ok"; publicRepos: number; followers: number; totalStars: number; topLanguages: string[]; computedScore: number }
  | { status: "not_found"; errorMessage: string }
  | { status: "error"; errorMessage: string };

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

/** Basit, şeffaf GitHub etkinlik puanı (0–100): kamuya açık depo, yıldız, takipçi ve dil çeşitliliği. */
export function computeGithubScore(input: { publicRepos: number; totalStars: number; followers: number; languageCount: number }): number {
  const repoPts = Math.min(40, input.publicRepos * 4);
  const starPts = Math.min(25, input.totalStars * 2);
  const langPts = Math.min(20, input.languageCount * 5);
  const followerPts = Math.min(15, input.followers * 2);
  return Math.max(0, Math.min(100, Math.round(repoPts + starPts + langPts + followerPts)));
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
 * GitHub API'den profil ve repo özetini çeker.
 * Kabul 21: Kesinti, zaman aşımı veya hız sınırı durumunda ASLA hata fırlatmaz; `status: "error"` döner.
 */
export async function fetchGithubProfile(
  username: string,
  opts: { fetchFn?: FetchLike; timeoutMs?: number; token?: string } = {},
): Promise<GithubFetchResult> {
  if (!USERNAME_RE.test(username)) return { status: "error", errorMessage: "Geçersiz kullanıcı adı." };
  const fetchFn = opts.fetchFn ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 4000;
  const token = opts.token ?? env().GITHUB_TOKEN;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "baun-gamejam-platform",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const userRes = await fetchWithRetry(`https://api.github.com/users/${encodeURIComponent(username)}`, headers, fetchFn, timeoutMs);
    if (userRes.status === 404) return { status: "not_found", errorMessage: "GitHub kullanıcısı bulunamadı." };
    if (!userRes.ok) return { status: "error", errorMessage: `GitHub API HTTP ${userRes.status}` };
    const u = (await userRes.json()) as { public_repos?: number; followers?: number };
    const publicRepos = Number(u.public_repos ?? 0);
    const followers = Number(u.followers ?? 0);

    let totalStars = 0;
    const langCounts = new Map<string, number>();
    const reposRes = await fetchWithRetry(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=30&sort=updated`,
      headers,
      fetchFn,
      timeoutMs,
    );
    if (reposRes.ok) {
      const repos = (await reposRes.json()) as Array<{ stargazers_count?: number; language?: string | null; fork?: boolean }>;
      if (Array.isArray(repos)) {
        for (const r of repos) {
          if (r.fork) continue;
          totalStars += Number(r.stargazers_count ?? 0);
          if (r.language) langCounts.set(r.language, (langCounts.get(r.language) ?? 0) + 1);
        }
      }
    }
    const topLanguages = [...langCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l]) => l);
    const computedScore = computeGithubScore({ publicRepos, totalStars, followers, languageCount: langCounts.size });
    return { status: "ok", publicRepos, followers, totalStars, topLanguages, computedScore };
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 120) : "GitHub erişilemedi";
    return { status: "error", errorMessage: msg };
  }
}
