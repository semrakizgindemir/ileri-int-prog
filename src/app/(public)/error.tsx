"use client";

import ErrorView, { type ErrorProps } from "@/components/ui/ErrorView";

/** Açık sayfa yüklenemezse üst bar yerinde kalır. */
export default function PublicError(props: ErrorProps) {
  return <main className="ui grid place-items-center"><ErrorView {...props} home={{ href: "/", label: "Ana sayfa" }} /></main>;
}
