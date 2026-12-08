import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import Dino from "@/components/dino/Dino";
import { getCurrentUser } from "@/modules/identity/context";
import { safeNext } from "@/modules/identity/redirect";
import LoginForm from "@/modules/identity/ui/LoginForm";

export const metadata: Metadata = { title: "Giriş — BAUNTEK Game Jam" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; ok?: string }> }) {
  const { next, ok } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4 flex items-end justify-between">
          <Link href="/" className="font-pixel text-lg font-bold">BAÜN<span className="text-accent">/JAM</span></Link>
          <Dino height={56} state="idle" />
        </div>
        <div className="px-card p-7">
          <h1 className="font-pixel text-3xl font-bold">Giriş</h1>
          <p className="mb-6 mt-1 text-muted">Hesabınla devam et.</p>
          {ok === "parola" && <p role="status" className="mb-5 border-[3px] border-accent bg-surface-2 px-3 py-2 text-sm font-medium">Parolan kaydedildi. Şimdi giriş yapabilirsin.</p>}
          <LoginForm next={next} />
          <Link href="/sifre-sifirla" className="mt-5 inline-block text-sm font-medium underline underline-offset-4 hover:text-accent">Parolamı unuttum</Link>
          <Link href="/kayit" className="mt-5 ml-6 inline-block text-sm font-medium underline underline-offset-4 hover:text-accent">Hesabın yok mu? Kayıt ol</Link>
        </div>
      </div>
    </main>
  );
}
