import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import Scene from "@/components/landing/Scene";

/** Giriş, kayıt, aktivasyon ve parola sayfalarının ortak çerçevesi: landing sahnesinin üstünde tek pencere. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ui relative flex flex-col">
      <Scene />
      <header className="relative flex h-14 shrink-0 items-center justify-between border-b-2 border-line bg-bg/85 px-4 sm:px-6">
        <Link href="/" className="brand"><span aria-hidden className="brand-logo">▶</span><span>BAÜN<i>/JAM</i></span></Link>
        <Link href="/" className="btn btn-sm"><ArrowLeft aria-hidden />Siteye dön</Link>
      </header>
      <main className="relative flex flex-1 items-start justify-center px-4 pb-24 pt-10 lg:justify-end lg:pr-[10%]">
        <div className="auth-box">{children}</div>
      </main>
    </div>
  );
}
