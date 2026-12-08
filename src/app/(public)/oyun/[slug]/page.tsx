import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/modules/identity/context";
import { getMyPublicVote } from "@/modules/judging/service";
import { PublicVoteButton } from "@/modules/judging/ui/JudgingForms";
import { getPublishedGamePage } from "@/modules/submissions/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oyun — BAUNTEK Game Jam" };

export default async function PublicGamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublishedGamePage(slug);
  if (!data) notFound();

  const session = await getCurrentUser();
  const myVote = await getMyPublicVote(session?.actor ?? null, data.game.eventId);

  const gameOrigin = new URL(env().GAME_ORIGIN).origin;
  const playUrl =
    data.finalVersion && data.finalVersion.kind === "html5" && data.finalVersion.buildStatus === "ready"
      ? `${gameOrigin}/g/${data.finalVersion.id}/${data.finalVersion.entryPath ?? "index.html"}`
      : null;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Link href="/" className="text-sm font-medium underline underline-offset-4">← Ana sayfa</Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-pixel text-4xl font-bold">{data.game.title}</h1>
          <p className="mt-1 font-mono text-sm text-muted">
            Takım: {data.teamName}
            {data.game.genre ? ` · ${data.game.genre}` : ""}
            {data.game.engine ? ` · ${data.game.engine}` : ""}
          </p>
        </div>
        {session ? (
          <PublicVoteButton eventId={data.game.eventId} gameId={data.game.id} gameSlug={data.game.slug} votedGameId={myVote?.gameId ?? null} />
        ) : (
          <Link href={`/giris?next=/oyun/${data.game.slug}`} className="px-btn bg-surface px-3 py-1.5 text-xs">
            Oylamak için giriş yap
          </Link>
        )}
      </header>

      {playUrl && (
        <section className="px-card p-3" aria-label="HTML5 oyun alanı">
          {/* Kabul 23: allow-same-origin YOKTUR — opak origin sandbox iframe */}
          <iframe
            title={data.game.title}
            src={playUrl}
            sandbox="allow-scripts allow-pointer-lock allow-fullscreen"
            referrerPolicy="no-referrer"
            allow="fullscreen"
            className="h-[520px] w-full border-2 border-[var(--border)] bg-black"
          />
        </section>
      )}

      <section className="px-card p-6 space-y-3">
        <h2 className="text-xl font-bold">Açıklama</h2>
        <p className="whitespace-pre-line text-sm">{data.game.description}</p>
        {data.game.githubUrl && (
          <p className="text-sm">
            <a href={data.game.githubUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">
              Kaynak kod (GitHub) ↗
            </a>
          </p>
        )}
      </section>
    </main>
  );
}
