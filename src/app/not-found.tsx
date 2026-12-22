import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sayfa bulunamadı — BAUNTEK Game Jam" };

/** Var olmayan ve yetki dışı sayfalar BİREBİR aynı ekranı gösterir: kaynağın varlığı sızdırılmaz. */
export default function NotFound() {
  return (
    <main className="ui grid place-items-center px-4">
      <div className="max-w-md text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-surface-2 text-muted"><SearchX aria-hidden className="size-6" /></span>
        <h1 className="text-xl font-semibold">Sayfa bulunamadı</h1>
        <p className="mt-2 text-muted">Adres yanlış olabilir ya da bu sayfaya erişimin olmayabilir.</p>
        <div className="mt-6 flex justify-center gap-2"><Link href="/" className="btn">Ana sayfa</Link><Link href="/panel" className="btn btn-primary">Panele git</Link></div>
      </div>
    </main>
  );
}
