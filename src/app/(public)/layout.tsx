import type { ReactNode } from "react";
import SiteNav from "@/components/landing/SiteNav";
import FeedbackProvider from "@/components/ui/Feedback";
import { NavProgress } from "@/components/ui/nav-pending";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/modules/identity/context";

/** Açık sayfaların ortak çerçevesi: üst bar sayfadan sayfaya değişmez. */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentUser();
  return <FeedbackProvider><NavProgress /><SiteNav userName={session?.user.fullName ?? null} demo={env().DEMO_LOGIN} />{children}</FeedbackProvider>;
}
