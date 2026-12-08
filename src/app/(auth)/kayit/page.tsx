import type { Metadata } from "next";
import Link from "next/link";
import RegisterForm from "@/modules/identity/ui/RegisterForm";

export const metadata: Metadata = { title: "Kayıt ol — BAUNTEK Game Jam" };

export default function RegisterPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="px-card p-7">
          <h1 className="font-pixel text-3xl font-bold">Kayıt ol</h1>
          <p className="mb-6 mt-1 text-muted">Yalnızca BAÜN öğrencileri başvurabilir. E-posta adresin, etkinleştirme bağlantısıyla doğrulanır.</p>
          <RegisterForm />
          <Link href="/giris" className="mt-5 inline-block text-sm font-medium underline underline-offset-4 hover:text-accent">← Zaten hesabım var</Link>
        </div>
      </div>
    </main>
  );
}
