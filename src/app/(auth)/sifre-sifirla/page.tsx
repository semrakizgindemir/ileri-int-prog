import type { Metadata } from "next";
import Link from "next/link";
import RequestResetForm from "@/modules/identity/ui/RequestResetForm";

export const metadata: Metadata = { title: "Parola sıfırlama — BAUNTEK Game Jam" };

export default function ResetRequestPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="px-card p-7">
          <h1 className="font-pixel text-3xl font-bold">Parola sıfırlama</h1>
          <p className="mb-6 mt-1 text-muted">E-posta adresini yaz, sıfırlama bağlantısını gönderelim.</p>
          <RequestResetForm />
          <Link href="/giris" className="mt-5 inline-block text-sm font-medium underline underline-offset-4 hover:text-accent">← Girişe dön</Link>
        </div>
      </div>
    </main>
  );
}
