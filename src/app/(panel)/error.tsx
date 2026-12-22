"use client";

import { TriangleAlert } from "lucide-react";

/** Beklenmeyen hata: ayrıntı kullanıcıya sızdırılmaz, sunucu günlüğüyle eşleşen kod gösterilir. */
export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="ui grid place-items-center px-4">
      <div role="alert" className="max-w-md text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-danger-bg text-danger"><TriangleAlert aria-hidden className="size-6" /></span>
        <h1 className="text-xl font-semibold">Bir şeyler ters gitti</h1>
        <p className="mt-2 text-muted">Sayfa yüklenemedi. Tekrar dene, sorun sürerse organizatöre haber ver.</p>
        {error.digest && <p className="mt-2 hint">Hata kodu: {error.digest}</p>}
        <button type="button" onClick={reset} className="btn btn-primary mt-6">Tekrar dene</button>
      </div>
    </main>
  );
}
