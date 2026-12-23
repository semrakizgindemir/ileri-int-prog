import { renderPdf, type PdfLine } from "@/lib/pdf";

/** Sertifika sayfası; iptal edilen belgelerde GEÇERSİZ damgası basılır. */
export function renderCertificatePdf(input: {
  serial: string;
  fullName: string;
  title: string;
  body: string;
  eventName: string;
  issuedDateTR: string;
  signer: string;
  verifyUrl: string;
  revoked: boolean;
}): Buffer {
  const lines: PdfLine[] = [
    { text: "BAÜN GAME JAM", size: 14 },
    { text: input.title, size: 26, gap: 48 },
    { text: input.fullName, size: 24, gap: 48 },
    { text: input.body, size: 13, gap: 22 },
    { text: `${input.eventName} - ${input.issuedDateTR}`, size: 13, gap: 36 },
    ...(input.signer ? [{ text: input.signer, size: 12, gap: 30 }] : []),
    { text: `Seri No: ${input.serial}`, gap: 34 },
    { text: `Doğrulama: ${input.verifyUrl}`, size: 10 },
    ...(input.revoked ? [{ text: "GEÇERSİZ / İPTAL EDİLDİ", size: 30, gap: 44 }] : []),
  ];
  return renderPdf(lines);
}
