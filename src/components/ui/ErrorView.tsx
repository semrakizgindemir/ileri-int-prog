"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { waitMessage } from "@/lib/wait";

/** error.tsx dosyalarının aldığı değerler. `retry` veriyi sunucudan yeniden ister. */
export type ErrorProps = { error: Error & { digest?: string }; retry: () => void };

/** Beklenmeyen hata: ayrıntı kullanıcıya sızdırılmaz, sunucu günlüğüyle eşleşen kod gösterilir. */
export default function ErrorView({ error, retry, home }: ErrorProps & { home?: { href: string; label: string } }) {
  const [busy, start] = useTransition();
  const wait = waitMessage(error);
  return (
    <div role="alert" className="mx-auto max-w-md px-4 py-12 text-center">
      <span className="mx-auto mb-4 grid size-12 place-items-center bg-danger-bg text-danger"><TriangleAlert aria-hidden className="size-6" /></span>
      <h1 className="page-title">{wait ? "Biraz yavaşla" : "Bir şeyler ters gitti"}</h1>
      <p className="mt-2 text-muted">{wait ?? "Sayfa yüklenemedi. Tekrar dene, sorun sürerse organizatöre haber ver."}</p>
      {!wait && error.digest && <p className="mt-2 hint">Hata kodu: {error.digest}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" disabled={busy} onClick={() => start(() => retry())} className="btn btn-primary">{busy ? "Deneniyor…" : "Tekrar dene"}</button>
        {home && <Link href={home.href} className="btn">{home.label}</Link>}
      </div>
    </div>
  );
}
