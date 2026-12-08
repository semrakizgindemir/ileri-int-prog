import type { Metadata } from "next";
import QrCode from "@/components/ui/QrCode";
import { env } from "@/lib/env";
import { verifyCertificateByCode } from "@/modules/certificates/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sertifika doğrulama — BAUNTEK Game Jam", robots: { index: false, follow: false } };

/** Herkese açık QR sertifika doğrulama sayfası (PDF 16, kabul 22). */
export default async function VerifyCertificatePage({ params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  const result = await verifyCertificateByCode(kod);
  const verifyUrl = `${env().APP_URL.replace(/\/$/, "")}/sertifika/${kod}`;

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 font-pixel text-3xl font-bold">Sertifika doğrulama</h1>
      {!result ? (
        <section role="alert" className="px-card p-6">
          <p className="font-bold text-red-700">Geçerli bir sertifika bulunamadı.</p>
        </section>
      ) : result.valid ? (
        <section className="px-card p-6 flex flex-wrap items-center justify-between gap-6 text-sm">
          <div className="space-y-2">
            <p className="inline-block border-2 border-green-700 bg-green-50 px-3 py-1 font-mono font-bold text-green-800">GEÇERLİ</p>
            <p className="text-lg font-bold">{result.snapshot.fullName}</p>
            <p>{result.snapshot.kindLabel} — {result.snapshot.eventName} ({result.snapshot.eventYear})</p>
            <p className="font-mono text-xs text-muted">Seri no: {result.serial} · Düzenleme: {result.snapshot.issuedDateTR}</p>
          </div>
          <QrCode value={verifyUrl} size={116} label={`Sertifika ${result.serial} QR doğrulama kodu`} />
        </section>
      ) : (
        <section role="alert" className="px-card border-red-700 p-6 flex flex-wrap items-center justify-between gap-6 text-sm">
          <div className="space-y-2">
            <p className="inline-block border-2 border-red-700 bg-red-50 px-3 py-1 font-mono font-bold text-red-800">GEÇERSİZ / İPTAL EDİLDİ</p>
            <p className="font-bold">{result.snapshot.fullName}</p>
            <p>{result.snapshot.kindLabel} — {result.snapshot.eventName}</p>
            <p className="font-mono text-xs text-muted">Seri no: {result.serial}</p>
          </div>
          <QrCode value={verifyUrl} size={116} label={`İptal edilen sertifika ${result.serial} QR kodu`} />
        </section>
      )}
    </main>
  );
}
