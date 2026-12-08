import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

/**
 * Depolama arayüzü: iş mantığı yalnızca bunu bilir. Yerelde disk, canlıda (Vercel'de disk yazılamaz) Blob/R2 uygulaması
 * `getStorage()` içinde değiştirilir; başka hiçbir yer değişmez. Anahtarlar HER ZAMAN bizim ürettiğimiz UUID'dir.
 */
export interface FileStorage {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const newStorageKey = () => randomUUID();

export class LocalDiskStorage implements FileStorage {
  constructor(private readonly root: string) {}

  /** Anahtar UUID değilse reddedilir: yol geçişi (`../`) yapısal olarak imkânsız. İlk iki karakter alt klasör (dizin şişmesini önler). */
  private pathOf(key: string) {
    if (!KEY.test(key)) throw new Error("Geçersiz depolama anahtarı");
    return path.join(this.root, key.slice(0, 2), key);
  }

  async put(key: string, data: Buffer) {
    const p = this.pathOf(key);
    await mkdir(path.dirname(p), { recursive: true, mode: 0o700 });
    await writeFile(p, data, { flag: "wx", mode: 0o600 }); // wx: var olan dosyanın üzerine asla yazma
  }
  async get(key: string) {
    return readFile(this.pathOf(key));
  }
  async delete(key: string) {
    await rm(this.pathOf(key), { force: true });
  }
}

let cached: FileStorage | undefined;
export function getStorage(): FileStorage {
  cached ??= new LocalDiskStorage(path.resolve(env().UPLOAD_DIR));
  return cached;
}
/** Yalnızca testler: depolamayı değiştirir. */
export const __setStorageForTests = (s: FileStorage | undefined) => { cached = s; };
