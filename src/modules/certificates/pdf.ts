/**
 * Harici tarayıcı/ağır bağımlılık gerektirmeyen minimal standart PDF 1.4 sertifika üreticisi.
 * Geçerli `%PDF-1.4` belgesi üretir; iptal edilen belgelerde büyük GEÇERSİZ / İPTAL EDİLDİ damgası basar.
 */
function asciiSafe(s: string): string {
  return s
    .replace(/ğ/g, "g").replace(/Ğ/g, "G")
    .replace(/ü/g, "u").replace(/Ü/g, "U")
    .replace(/ş/g, "s").replace(/Ş/g, "S")
    .replace(/ı/g, "i").replace(/İ/g, "I")
    .replace(/ö/g, "o").replace(/Ö/g, "O")
    .replace(/ç/g, "c").replace(/Ç/g, "C")
    .replace(/[()\\]/g, (m) => `\\${m}`)
    .replace(/[^\x20-\x7e]/g, " ");
}

export function renderCertificatePdf(input: {
  serial: string;
  fullName: string;
  eventName: string;
  kindLabel: string;
  issuedDateTR: string;
  verifyUrl: string;
  revoked: boolean;
}): Buffer {
  const lines = [
    "BT",
    "/F1 26 Tf 72 500 Td (BAUN GAME JAM SERTIFIKASI) Tj",
    `/F1 18 Tf 0 -48 Td (${asciiSafe(input.kindLabel)}) Tj`,
    `/F1 24 Tf 0 -44 Td (${asciiSafe(input.fullName)}) Tj`,
    `/F1 14 Tf 0 -36 Td (${asciiSafe(input.eventName)} - ${asciiSafe(input.issuedDateTR)}) Tj`,
    `/F1 11 Tf 0 -48 Td (Seri No: ${asciiSafe(input.serial)}) Tj`,
    `/F1 10 Tf 0 -20 Td (QR Dogrulama: ${asciiSafe(input.verifyUrl)}) Tj`,
    ...(input.revoked ? ["/F1 30 Tf 0 -60 Td (GECERSIZ / IPTAL EDILDI) Tj"] : []),
    "ET",
  ].join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(lines, "utf8")} >>\nstream\n${lines}\nendstream\nendobj\n`,
  ];

  let out = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(out, "utf8"));
    out += obj;
  }
  const xrefPos = Buffer.byteLength(out, "utf8");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "utf8");
}
