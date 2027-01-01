import type { ReactNode } from "react";
import FeedbackProvider from "@/components/ui/Feedback";

/** Başvuru formu bir iş ekranıdır: panelin form dilini kullanır (piksel başlık, sade alanlar). */
export default function ApplyLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ui">
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8"><FeedbackProvider>{children}</FeedbackProvider></main>
    </div>
  );
}
