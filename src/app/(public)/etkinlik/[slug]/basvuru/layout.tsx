import Link from "next/link";
import type { ReactNode } from "react";
import FeedbackProvider from "@/components/ui/Feedback";

/** Başvuru formu bir iş ekranıdır: sitenin piksel dili yerine panelin sade form dilini kullanır. */
export default function ApplyLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ui">
      <header className="flex h-14 items-center justify-between border-b border-line px-4 sm:px-6">
        <Link href="/" className="text-[0.9375rem] font-bold tracking-tight">BAÜN <span className="text-accent">Game Jam</span></Link>
        <Link href="/panel" className="btn btn-sm">Panelim</Link>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8"><FeedbackProvider>{children}</FeedbackProvider></main>
    </div>
  );
}
