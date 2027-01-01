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
    <main className="page max-w-3xl!">
      <h1 className="mb-8">Sertifika doğrulama</h1>
      {!result ? (
        <section role="alert" className="bg-surface p-7">
          <p className="font-bold text-danger">Geçerli bir sertifika bulunamadı.</p>
        </section>
      ) : result.valid ? (
        <section className="flex flex-wrap items-center justify-between gap-6 bg-surface p-7">
          <div className="space-y-2">
            <p className="inline-block bg-ok-bg px-3 py-1 font-bold text-ok">Geçerli</p>
            <p className="text-2xl font-bold">{result.snapshot.fullName}</p>
            <p>{result.snapshot.kindLabel}, {result.snapshot.eventName} ({result.snapshot.eventYear})</p>
            <p className="text-muted">Seri no: {result.serial}, düzenleme: {result.snapshot.issuedDateTR}</p>
          </div>
          <QrCode value={verifyUrl} size={116} label={`Sertifika ${result.serial} QR doğrulama kodu`} />
        </section>
      ) : (
        <section role="alert" className="flex flex-wrap items-center justify-between gap-6 bg-surface p-7">
          <div className="space-y-2">
            <p className="inline-block bg-danger-bg px-3 py-1 font-bold text-danger">Geçersiz, iptal edildi</p>
            <p className="font-bold">{result.snapshot.fullName}</p>
            <p>{result.snapshot.kindLabel}, {result.snapshot.eventName}</p>
            <p className="text-muted">Seri no: {result.serial}</p>
          </div>
          <QrCode value={verifyUrl} size={116} label={`İptal edilen sertifika ${result.serial} QR kodu`} />
        </section>
      )}
    </main>
  );
}
