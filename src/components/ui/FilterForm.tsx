"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ComponentProps, FormEvent } from "react";
import { navStart } from "./nav-pending";

/**
 * Listeyi süzen form. Sayfa yeniden yüklenmez, yalnızca liste değişir; boş bırakılan alanlar adrese yazılmaz.
 * `key` adrese bağlıdır: "Temizle"ye basınca alanlar da boşalır.
 */
export default function FilterForm(props: ComponentProps<"form">) {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams().toString();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && v.trim()) q.append(k, v.trim());
    const href = q.size ? `${pathname}?${q}` : pathname;
    navStart(href);
    router.push(href, { scroll: false });
  };
  return <form key={params} {...props} method="get" onSubmit={submit} />;
}
