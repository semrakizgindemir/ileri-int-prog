import { deflateRawSync, inflateRawSync } from "node:zlib";

export const ALLOWED_GAME_MIME: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  mjs: "application/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  wasm: "application/wasm",
  txt: "text/plain; charset=utf-8",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  bin: "application/octet-stream",
  pck: "application/octet-stream", // Godot web çıktısının veri paketi
  data: "application/octet-stream", // Unity WebGL çıktısının (sıkıştırmasız) veri dosyası
};

const MAX_FILES = 2000;
const MAX_TOTAL_BYTES = 200 * 1024 * 1024; // 200 MB açılmış toplam (zip bombası koruması)
const MAX_SINGLE_BYTES = 50 * 1024 * 1024; // 50 MB tek dosya

/** Yol normalizasyonu ve güvenlik doğrulaması (docs/PLAN/05-faz5 §5.3). */
export function validateGameEntryPath(rawPath: string): { ok: true; cleanPath: string; ext: string } | { ok: false; error: string } {
  if (!rawPath || rawPath.includes("\0") || rawPath.includes("\\")) return { ok: false, error: `Geçersiz dosya yolu: ${rawPath}` };
  if (rawPath.startsWith("/") || /^[A-Za-z]:/.test(rawPath)) return { ok: false, error: `Mutlak yol yasak: ${rawPath}` };
  const parts = rawPath.split("/").filter((p) => p.length > 0);
  if (parts.length === 0) return { ok: false, error: "Boş dosya yolu." };
  for (const part of parts) {
    if (part === "." || part === ".." || part === "__MACOSX" || part.startsWith(".")) {
      return { ok: false, error: `İzinsiz yol parçası: ${rawPath}` };
    }
  }
  const fileName = parts[parts.length - 1]!;
  const dotParts = fileName.split(".");
  if (dotParts.length < 2) return { ok: false, error: `Uzantısız dosya yasak: ${rawPath}` };
  // Çift uzantı koruması (örn. index.html.exe)
  const ext = dotParts[dotParts.length - 1]!.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_GAME_MIME, ext)) {
    return { ok: false, error: `İzinsiz dosya uzantısı (.${ext}): ${rawPath}` };
  }
  const forbiddenMid = new Set(["exe", "bat", "cmd", "sh", "php", "jsp", "asp", "dll", "msi", "ps1"]);
  for (const mid of dotParts.slice(1, -1)) {
    if (forbiddenMid.has(mid.toLowerCase())) return { ok: false, error: `Çift uzantı yasak: ${rawPath}` };
  }
  return { ok: true, cleanPath: parts.join("/"), ext };
}

export type ExtractedGameFile = { path: string; data: Buffer; mime: string };

/**
 * Harici güvensiz paket gerektirmeden, Node yerleşik `zlib` ile güvenli ZIP açıcı ve doğrulayıcı.
 * Kötü niyetli zip varsayar: gerçek açılmış boyut sayacı (zip bombası), yol geçişi, sembolik bağ, izinsiz uzantı reddi.
 */
export function extractAndValidateHtml5Zip(
  zipBuf: Buffer,
  limits: { maxFiles?: number; maxTotalBytes?: number; maxSingleBytes?: number } = {},
): { ok: true; files: ExtractedGameFile[]; totalBytes: number } | { ok: false; error: string } {
  const maxFiles = limits.maxFiles ?? MAX_FILES;
  const maxTotal = limits.maxTotalBytes ?? MAX_TOTAL_BYTES;
  const maxSingle = limits.maxSingleBytes ?? MAX_SINGLE_BYTES;

  if (zipBuf.length < 22 || zipBuf.readUInt32LE(0) !== 0x04034b50) {
    return { ok: false, error: "Geçerli bir ZIP dosyası değil." };
  }

  // End of Central Directory (EOCD) imzasını sondan ara
  let eocd = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return { ok: false, error: "Bozuk ZIP: merkez dizin bulunamadı." };

  const cdEntries = zipBuf.readUInt16LE(eocd + 10);
  const cdOffset = zipBuf.readUInt32LE(eocd + 16);
  if (cdEntries > maxFiles) return { ok: false, error: `ZIP en fazla ${maxFiles} dosya içerebilir.` };

  const files: ExtractedGameFile[] = [];
  const seen = new Set<string>();
  let totalBytes = 0;
  let pos = cdOffset;

  for (let i = 0; i < cdEntries; i++) {
    if (pos + 46 > zipBuf.length || zipBuf.readUInt32LE(pos) !== 0x02014b50) {
      return { ok: false, error: "Bozuk ZIP merkez dizin kaydı." };
    }
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const extAttrs = zipBuf.readUInt32LE(pos + 38);
    const localOffset = zipBuf.readUInt32LE(pos + 42);
    const rawName = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    // Unix sembolik bağ (0o120000) reddi
    const unixMode = (extAttrs >>> 16) & 0o170000;
    if (unixMode === 0o120000) return { ok: false, error: `Sembolik bağ yasak: ${rawName}` };

    // Dizin girdisi atlanır
    if (rawName.endsWith("/")) continue;

    const checked = validateGameEntryPath(rawName);
    if (!checked.ok) return checked;
    if (seen.has(checked.cleanPath)) return { ok: false, error: `Yinelenen dosya yolu: ${checked.cleanPath}` };
    seen.add(checked.cleanPath);

    if (localOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localOffset) !== 0x04034b50) {
      return { ok: false, error: "Bozuk yerel ZIP başlığı." };
    }
    const lNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    if (dataStart + compSize > zipBuf.length) return { ok: false, error: "ZIP veri sınır dışı." };

    const compressed = zipBuf.subarray(dataStart, dataStart + compSize);
    let data: Buffer;
    try {
      if (method === 0) {
        data = Buffer.from(compressed);
      } else if (method === 8) {
        data = inflateRawSync(compressed, { maxOutputLength: Math.min(maxSingle, maxTotal - totalBytes) + 1 });
      } else {
        return { ok: false, error: `Desteklenmeyen sıkıştırma yöntemi (${method}).` };
      }
    } catch {
      return { ok: false, error: "ZIP açma hatası veya boyut sınırı aşıldı (zip bombası koruması)." };
    }

    if (data.length > maxSingle) return { ok: false, error: `Tek dosya boyut sınırı aşıldı: ${checked.cleanPath}` };
    totalBytes += data.length;
    if (totalBytes > maxTotal) return { ok: false, error: "Toplam açılmış boyut sınırı aşıldı." };
    if (files.length >= maxFiles) return { ok: false, error: `En fazla ${maxFiles} dosya kabul edilir.` };

    files.push({ path: checked.cleanPath, data, mime: ALLOWED_GAME_MIME[checked.ext]! });
  }

  if (!seen.has("index.html")) return { ok: false, error: "HTML5 paketinde kök dizinde index.html zorunludur." };
  return { ok: true, files, totalBytes };
}

/** Testler ve paketleme için basit, standart ZIP üretici (DEFLATE). */
export function buildZipBuffer(entries: ReadonlyArray<{ name: string; data: Buffer | string }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, "utf8");
    const raw = typeof e.data === "string" ? Buffer.from(e.data, "utf8") : e.data;
    const comp = deflateRawSync(raw);
    const crc = crc32(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc >>> 0, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc >>> 0, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    locals.push(local, comp);
    centrals.push(central);
    offset += local.length + comp.length;
  }

  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
