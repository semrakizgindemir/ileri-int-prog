import type { ReactNode } from "react";
import SiteNav from "@/components/landing/SiteNav";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/modules/identity/context";

/** Açık sayfaların ortak çerçevesi: üst bar sayfadan sayfaya değişmez. */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentUser();
  return <><SiteNav userName={session?.user.fullName ?? null} demo={env().DEMO_LOGIN} />{children}</>;
}
