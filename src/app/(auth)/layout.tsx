import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import Scene from "@/components/landing/Scene";
import { NavProgress } from "@/components/ui/nav-pending";

/** Giriş, kayıt, aktivasyon ve parola sayfalarının ortak çerçevesi: landing sahnesinin üstünde tek pencere. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ui relative flex flex-col">
      <NavProgress />
      <Scene />
      <header className="site-nav shrink-0">
        <Link href="/" className="wordmark">BAUNTEK Game Jam</Link>
        <Link href="/" className="site-enter gap-2"><ArrowLeft aria-hidden className="size-5" />Siteye dön</Link>
      </header>
      <main className="relative flex flex-1 items-start justify-center px-4 pb-24 pt-10 lg:justify-end lg:pr-[10%]">
        <div className="auth-box">{children}</div>
      </main>
    </div>
  );
}
