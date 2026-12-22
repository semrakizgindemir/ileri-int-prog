import type { Metadata } from "next";
import ReviewDetail from "../ReviewDetail";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Başvuru inceleme — BAUNTEK Game Jam" };

export default async function ApplicationReviewPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <ReviewDetail slug={slug} id={id} />;
}
