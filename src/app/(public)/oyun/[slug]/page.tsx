import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/modules/identity/context";
import { getMyPublicVote, getVoteBlock } from "@/modules/judging/service";
import { PublicVoteButton } from "@/modules/judging/ui/JudgingForms";
import { getPublishedGamePage } from "@/modules/submissions/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oyun — BAUNTEK Game Jam" };

export default async function PublicGamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublishedGamePage(slug);
  if (!data) notFound();

  const session = await getCurrentUser();
  const [myVote, block] = await Promise.all([
    getMyPublicVote(session?.actor ?? null, data.game.eventId),
    getVoteBlock(session?.actor ?? null, data.game.eventId, data.game.id),
  ]);

  const gameOrigin = new URL(env().GAME_ORIGIN).origin;
  const playUrl =
    data.finalVersion && data.finalVersion.kind === "html5" && data.finalVersion.buildStatus === "ready"
      ? `${gameOrigin}/g/${data.finalVersion.id}/${data.finalVersion.entryPath ?? "index.html"}`
      : null;

  return (
    <main className="page">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1>{data.game.title}</h1>
          <p className="mt-3 text-lg text-muted">{[data.teamName, data.game.genre, data.game.engine].filter(Boolean).join(", ")}</p>
        </div>
        {block && !myVote ? <p className="text-muted">{block}</p> : session ? (
          <PublicVoteButton eventId={data.game.eventId} gameId={data.game.id} gameSlug={data.game.slug} votedGameId={myVote?.gameId ?? null} />
        ) : (
          <Link href={`/giris?next=/oyun/${data.game.slug}`} className="pb">
            Oylamak için giriş yap
          </Link>
        )}
      </header>

      {/* eslint-disable @next/next/no-img-element -- yüklenen görseller yetkili uçtan gelir */}
      {data.game.coverUrl && <img src={data.game.coverUrl} alt={`${data.game.title} kapak görseli`} className="max-h-80 w-full object-cover" />}

      {playUrl && (
        <section aria-label="HTML5 oyun alanı">
          {/* Kabul 23: allow-same-origin YOKTUR — opak origin sandbox iframe */}
          <iframe
            title={data.game.title}
            src={playUrl}
            sandbox="allow-scripts allow-pointer-lock"
            referrerPolicy="no-referrer"
            allow="fullscreen"
            className="h-[min(520px,70svh)] w-full bg-black"
          />
        </section>
      )}

      <section className="max-w-[68ch] space-y-4 text-lg">
        <h2>Oyun hakkında</h2>
        <p className="whitespace-pre-line">{data.game.description}</p>
        {([["Nasıl oynanır?", data.game.howToPlay], ["Teknolojiler", data.game.technologies], ["Ekip görev dağılımı", data.game.memberTasks]] as const).map(([title, text]) => text && (
          <div key={title}><h3 className="font-bold">{title}</h3><p className="whitespace-pre-line">{text}</p></div>
        ))}
        <p className="flex flex-wrap gap-4">
          {data.game.videoUrl && <a href={data.game.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="hit inline-flex items-center gap-2 underline">Tanıtım videosu<ExternalLink aria-hidden className="size-4" /></a>}
          {data.game.downloadUrl && <a href={data.game.downloadUrl} target="_blank" rel="noopener noreferrer nofollow" className="hit inline-flex items-center gap-2 underline">Oyunu indir<ExternalLink aria-hidden className="size-4" /></a>}
        </p>
        {data.game.githubUrl && (
          <p>
            <a href={data.game.githubUrl} target="_blank" rel="noopener noreferrer nofollow" className="hit inline-flex items-center gap-2 underline">
              Kaynak kod (GitHub)<ExternalLink aria-hidden className="size-4" />
            </a>
          </p>
        )}
      </section>

      {data.game.screenshots.length > 0 && (
        <section aria-label="Ekran görüntüleri" className="grid gap-3 sm:grid-cols-2">
          {data.game.screenshots.map((src, i) => <img key={src} src={src} alt={`${data.game.title} ekran görüntüsü ${i + 1}`} loading="lazy" className="w-full" />)}
        </section>
      )}

      {(data.teamProfile || data.teamLogoUrl) && (
        <section className="flex items-start gap-5">
          {data.teamLogoUrl && <img src={data.teamLogoUrl} alt={`${data.teamName} logosu`} className="size-16 object-cover" />}
          <div><h2>{data.teamName}</h2>{data.teamProfile && <p className="mt-2 text-lg">{data.teamProfile}</p>}</div>
        </section>
      )}
    </main>
  );
}
