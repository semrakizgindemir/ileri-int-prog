"use client";

import ErrorView, { type ErrorProps } from "@/components/ui/ErrorView";

/** Sayfa yüklenemezse etkinlik menüsü yerinde kalır, yalnızca içerik değişir. */
export default function PageError(props: ErrorProps) {
  return <ErrorView {...props} />;
}
