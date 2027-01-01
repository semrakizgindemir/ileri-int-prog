"use client";

import ErrorView, { type ErrorProps } from "@/components/ui/ErrorView";

/** Öbür hata ekranlarının yakalayamadığı her şey (ör. üst bar yüklenemedi). */
export default function RootError(props: ErrorProps) {
  return <main className="ui grid place-items-center"><ErrorView {...props} home={{ href: "/", label: "Ana sayfa" }} /></main>;
}
