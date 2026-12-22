import type { Metadata } from "next";
import Link from "next/link";
import RegisterForm from "@/modules/identity/ui/RegisterForm";

export const metadata: Metadata = { title: "Kayıt ol — BAUNTEK Game Jam" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Kayıt ol</h1>
      <p className="mb-6 mt-1 text-muted">Yalnızca BAÜN öğrencileri başvurabilir. Adresin, e-postana gelen etkinleştirme bağlantısıyla doğrulanır.</p>
      <RegisterForm />
      <p className="mt-6 border-t border-line pt-5 text-muted">Hesabın var mı? <Link href="/giris" className="link">Giriş yap</Link></p>
    </>
  );
}
