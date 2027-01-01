import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/modules/identity/context";
import { safeNext } from "@/modules/identity/redirect";
import LoginForm from "@/modules/identity/ui/LoginForm";

export const metadata: Metadata = { title: "Giriş — BAUNTEK Game Jam" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; ok?: string }> }) {
  const { next, ok } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));
  const applying = /^\/etkinlik\/[^/]+\/basvuru$/.test(safeNext(next));
  return (
    <>
      <h1 className="page-title">{applying ? "Başvurmak için giriş yap" : "Giriş yap"}</h1>
      {applying && ok !== "parola" ? (
        <div className="mb-6 mt-2 text-muted">
          <p>Hesabın yoksa üç adım yeter:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li><Link href={`/kayit?next=${encodeURIComponent(safeNext(next))}`} className="link">BAÜN e-postanla hesap aç</Link></li>
            <li>E-postandaki bağlantıyla parolanı belirle</li>
            <li>Başvuru formunu doldur</li>
          </ol>
        </div>
      ) : <p className="mb-6 mt-1 text-muted">Öğrenci, eğitmen, jüri ve organizatör buradan girer. Panelin rolüne göre açılır.</p>}
      {ok === "parola" && <p role="status" className="notice notice-ok mb-5">Parolan kaydedildi. Şimdi giriş yapabilirsin.</p>}
      <LoginForm next={next} />
      <div className="mt-6 flex flex-wrap justify-between gap-x-4 gap-y-2 border-t border-line pt-5">
        <Link href={next ? `/kayit?next=${encodeURIComponent(next)}` : "/kayit"} className="link hit">Hesap oluştur</Link>
        <Link href="/sifre-sifirla" className="link hit">Parolamı unuttum</Link>
      </div>
      {env().DEMO_LOGIN && <Link href="/gez" className="btn mt-5 w-full">Siteyi hesapsız gez</Link>}
    </>
  );
}
