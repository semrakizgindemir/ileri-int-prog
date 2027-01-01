"use client";

import ErrorView, { type ErrorProps } from "@/components/ui/ErrorView";

/** Menü bile yüklenemediyse. Sayfanın kendi hatası menünün yanında gösterilir (panel/(home) ve panel/etkinlik/[slug]). */
export default function PanelError(props: ErrorProps) {
  return <main className="grid min-h-dvh place-items-center"><ErrorView {...props} home={{ href: "/", label: "Ana sayfa" }} /></main>;
}
