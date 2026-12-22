import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/modules/identity/context";
import { safeNext } from "@/modules/identity/redirect";
import LoginForm from "@/modules/identity/ui/LoginForm";

export const metadata: Metadata = { title: "Giriş — BAUNTEK Game Jam" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; ok?: string }> }) {
  const { next, ok } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Giriş yap</h1>
      <p className="mb-6 mt-1 text-muted">Panele devam etmek için hesabına gir.</p>
      {ok === "parola" && <p role="status" className="notice notice-ok mb-5">Parolan kaydedildi. Şimdi giriş yapabilirsin.</p>}
      <LoginForm next={next} />
      <div className="mt-6 flex flex-wrap justify-between gap-x-4 gap-y-2 border-t border-line pt-5">
        <Link href="/kayit" className="link">Hesap oluştur</Link>
        <Link href="/sifre-sifirla" className="link">Parolamı unuttum</Link>
      </div>
    </>
  );
}
