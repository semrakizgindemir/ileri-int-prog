import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Giriş, kayıt, aktivasyon ve parola sayfalarının ortak çerçevesi. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ui flex flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
        <Link href="/" className="text-[0.9375rem] font-bold tracking-tight">BAÜN <span className="text-accent">Game Jam</span></Link>
        <Link href="/" className="btn btn-ghost btn-sm"><ArrowLeft aria-hidden />Siteye dön</Link>
      </header>
      <main className="grid flex-1 place-items-center px-4 pb-20 pt-6">
        <div className="card w-full max-w-[26rem] p-6 sm:p-8">{children}</div>
      </main>
    </div>
  );
}
