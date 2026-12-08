import { createHash } from "node:crypto";
import { validationError } from "@/lib/errors";
import type { FILE_TYPES } from "./schema";

export type DetectedType = (typeof FILE_TYPES)[number];

const MIME: Record<DetectedType, string> = { pdf: "application/pdf", png: "image/png", jpeg: "image/jpeg" };
const EXTENSIONS: Record<DetectedType, readonly string[]> = { pdf: ["pdf"], png: ["png"], jpeg: ["jpg", "jpeg"] };
// Gerçek uzantıdan önce bu uzantılardan biri geçiyorsa ("rapor.exe.pdf") ad reddedilir.
const DANGEROUS = new Set(["exe", "dll", "bat", "cmd", "com", "scr", "msi", "sh", "ps1", "vbs", "js", "jar", "php", "html", "htm", "svg", "hta", "lnk", "docm", "xlsm"]);
// PDF'te etkin içerik (betik, otomatik eylem, gömülü dosya, form gönderimi). Yalnızca ham nesne adlarını tarar (bkz. sınırlılık).
const PDF_ACTIVE = /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA|RichMedia|XFA|SubmitForm|ImportData|GoToR|GoToE)(?![A-Za-z0-9])/;

export const mimeOf = (t: DetectedType) => MIME[t];

/** Türü dosyanın İLK BAYTLARINDAN tespit eder; uzantı ve istemcinin Content-Type'ı güvenilmezdir. */
export function detectType(b: Buffer): DetectedType | null {
  if (b.length >= 5 && b.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  return null;
}

/** Orijinal adı yalnızca GÖRÜNTÜLEME için temizler: yol bileşenleri, denetim karakterleri ve bidi yönlendirmeleri atılır. */
export function sanitizeFileName(raw: string): string {
  const base = raw.normalize("NFC").split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, "")
    .replace(/\s+/g, " ").trim().replace(/^\.+/, "");
  if (!cleaned) return "dosya";
  if (cleaned.length <= 100) return cleaned;
  const dot = cleaned.lastIndexOf(".");
  const ext = dot > 0 ? cleaned.slice(dot, dot + 10) : "";
  return cleaned.slice(0, 100 - ext.length) + ext;
}

function checkName(name: string, type: DetectedType) {
  const parts = name.toLowerCase().split(".");
  const ext = parts.length > 1 ? parts[parts.length - 1]! : "";
  if (!EXTENSIONS[type].includes(ext)) throw validationError("Dosya uzantısı içeriğiyle uyuşmuyor.");
  if (parts.slice(1, -1).some((p) => DANGEROUS.has(p))) throw validationError("Dosya adı güvenli değil (çift uzantı).");
}

function checkStructure(b: Buffer, type: DetectedType) {
  const tail = b.subarray(Math.max(0, b.length - 2048));
  if (type === "pdf") {
    if (!tail.toString("latin1").includes("%%EOF")) throw validationError("PDF dosyası bozuk veya eksik.");
    if (PDF_ACTIVE.test(b.toString("latin1"))) throw validationError("PDF etkin içerik (betik/gömülü dosya) barındırıyor; reddedildi.");
  } else if (type === "png") {
    if (!b.subarray(b.length - 12).equals(Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]))) throw validationError("PNG dosyası bozuk veya eksik.");
  } else if (!tail.subarray(Math.max(0, tail.length - 64)).includes(Buffer.from([0xff, 0xd9]))) {
    throw validationError("JPEG dosyası bozuk veya eksik.");
  }
}

export type Inspected = { type: DetectedType; mime: string; safeName: string; sha256: string; size: number };

/**
 * Yüklemenin tüm içerik denetimi. Hata mesajları kullanıcıya gösterilir (iç ayrıntı içermez).
 * SINIRLILIK: PDF taraması ham nesne adlarına bakar; sıkıştırılmış nesne akışları içindeki betik görülemez. Bu yüzden
 * dosyalar asla bu origin'de satır içi çalıştırılmaz (indirme `attachment` + `nosniff` + sandbox CSP).
 */
export function inspectFile(data: Buffer, opts: { name: string; allowed: readonly DetectedType[]; maxBytes: number }): Inspected {
  if (data.length === 0) throw validationError("Dosya boş.");
  if (data.length > opts.maxBytes) throw validationError(`Dosya en fazla ${Math.floor(opts.maxBytes / 1024 / 1024)} MB olabilir.`);
  const type = detectType(data);
  if (!type || !opts.allowed.includes(type)) throw validationError(`İzin verilen dosya türleri: ${opts.allowed.map((t) => t.toUpperCase()).join(", ")}.`);
  const safeName = sanitizeFileName(opts.name);
  checkName(safeName, type);
  checkStructure(data, type);
  return { type, mime: MIME[type], safeName, sha256: createHash("sha256").update(data).digest("hex"), size: data.length };
}

/** Gövdeyi akıştan okur; sınır aşılınca akışı keser (belleği şişirmez). */
export async function readLimited(stream: ReadableStream<Uint8Array> | null, maxBytes: number): Promise<Buffer> {
  if (!stream) throw validationError("Dosya gönderilmedi.");
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) { await reader.cancel().catch(() => undefined); throw validationError(`Dosya en fazla ${Math.floor(maxBytes / 1024 / 1024)} MB olabilir.`); }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
