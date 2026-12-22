import type { Metadata } from "next";
import Link from "next/link";
import RequestResetForm from "@/modules/identity/ui/RequestResetForm";

export const metadata: Metadata = { title: "Parola sıfırlama — BAUNTEK Game Jam" };

export default function ResetRequestPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Parola sıfırlama</h1>
      <p className="mb-6 mt-1 text-muted">E-posta adresini yaz, sıfırlama bağlantısını gönderelim.</p>
      <RequestResetForm />
      <p className="mt-6 border-t border-line pt-5"><Link href="/giris" className="link">Girişe dön</Link></p>
    </>
  );
}
