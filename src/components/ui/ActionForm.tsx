"use client";

import type { ReactNode } from "react";
import FormMessage from "./FormMessage";
import { useKeepForm } from "./useKeepForm";

/** Tek düğmelik işlem formu (kaldır, geri yükle…): sonuç bildirim olarak, hata satırın yanında görünür. */
export default function ActionForm({ action, className, inArchive, children }: {
  action: (prev: { error?: string; ok?: string }, f: FormData) => Promise<{ error?: string; ok?: string }>;
  className?: string;
  /** Arşivlenmiş etkinlikte de açık kalan işlem. */
  inArchive?: boolean;
  children: ReactNode;
}) {
  const [state, onSubmit, pending] = useKeepForm(action, { toast: true });
  return (
    <form onSubmit={onSubmit} className={className} data-open={inArchive || undefined}>
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      <FormMessage error={state.error} />
    </form>
  );
}
