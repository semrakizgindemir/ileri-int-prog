"use client";

import "./globals.css";
import ErrorView, { type ErrorProps } from "@/components/ui/ErrorView";

/** Kök düzen de yüklenemediyse: Next bu dosyayı onun yerine koyar, bu yüzden kendi <html>'i vardır. */
export default function GlobalError(props: ErrorProps) {
  return (
    <html lang="tr" data-palette="yagmur" data-mode="dark">
      <body><title>Bir şeyler ters gitti — BAUNTEK Game Jam</title><main className="ui grid place-items-center"><ErrorView {...props} /></main></body>
    </html>
  );
}
