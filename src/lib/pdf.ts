/**
 * Bağımlılıksız, küçük PDF 1.4 yazıcısı (A4 yatay, Helvetica). Sertifika ve raporlar için.
 * Türkçe harfler için kodlama Windows-1254 düzenindedir: WinAnsi + /Differences (Ğ İ Ş ğ ı ş).
 */
export type PdfLine = { text: string; size?: number; gap?: number };

const TURKISH: Record<string, number> = { "Ğ": 208, "İ": 221, "Ş": 222, "ğ": 240, "ı": 253, "ş": 254 };

function encode(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFC")) {
    const code = TURKISH[ch] ?? ch.charCodeAt(0);
    const printable = TURKISH[ch] !== undefined || (code >= 32 && code <= 126) || (code >= 160 && code <= 255 && !(ch in TURKISH) && !"ÐÝÞðýþ".includes(ch));
    const c = printable ? String.fromCharCode(code) : " ";
    out += c === "(" || c === ")" || c === "\\" ? `\\${c}` : c;
  }
  return out;
}

/** Kaba genişlik tahminiyle satır kaydırma (Helvetica ortalama karakter ≈ 0.52 × punto). */
export function wrap(text: string, size: number, width = 698): string[] {
  const max = Math.max(10, Math.floor(width / (size * 0.52)));
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(/\s+/).flatMap((w) => w.match(new RegExp(`.{1,${max}}`, "g")) ?? [""])) {
      if (line && line.length + word.length + 1 > max) { lines.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    return [...lines, line];
  });
}

/** Satırları yukarıdan aşağı yazar; sayfa dolunca yeni sayfa açar. */
export function renderPdf(lines: PdfLine[]): Buffer {
  const pages: string[][] = [[]];
  let y = 540;
  for (const l of lines) {
    const size = l.size ?? 11;
    for (const text of wrap(l.text, size)) {
      y -= l.gap ?? Math.round(size * 1.6);
      if (y < 40) { pages.push([]); y = 540 - size; }
      pages.at(-1)!.push(`BT /F1 ${size} Tf 72 ${y} Td (${encode(text)}) Tj ET`);
    }
  }

  // 1 katalog, 2 sayfa ağacı, 3 yazı tipi, 4 kodlama; sonra her sayfa için sayfa + içerik nesnesi.
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding 4 0 R >>",
    "<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [208 /Gbreve 221 /Idotaccent /Scedilla 240 /gbreve 253 /dotlessi /scedilla] >>",
    ...pages.flatMap((content, i) => {
      const body = content.join("\n");
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
        `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
      ];
    }),
  ];

  // latin1: her karakter bir bayt, böylece konum = karakter sayısı
  let out = "%PDF-1.4\n";
  const offsets = objects.map((obj, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
