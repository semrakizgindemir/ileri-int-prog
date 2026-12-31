import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { fileContents } from "./schema";

/**
 * Depolama arayüzü: iş mantığı yalnızca bunu bilir. Diskli sunucuda klasör, Vercel'de (disk kalıcı değil) veritabanı kullanılır;
 * seçim yalnızca `getStorage()` içindedir. Anahtarlar HER ZAMAN bizim ürettiğimiz UUID'dir.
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

/** İçeriği `file_contents` tablosunda tutar. Davranışı diskle aynıdır: üzerine yazmaz, olmayan anahtarda hata verir. */
export class DatabaseStorage implements FileStorage {
  private check(key: string) {
    if (!KEY.test(key)) throw new Error("Geçersiz depolama anahtarı");
    return key;
  }

  async put(key: string, data: Buffer) {
    await db().insert(fileContents).values({ storageKey: this.check(key), data }); // birincil anahtar: aynı anahtar ikinci kez yazılamaz
  }
  async get(key: string) {
    const [row] = await db().select({ data: fileContents.data }).from(fileContents).where(eq(fileContents.storageKey, this.check(key)));
    if (!row) throw new Error("Dosya içeriği bulunamadı");
    return row.data;
  }
  async delete(key: string) {
    await db().delete(fileContents).where(eq(fileContents.storageKey, this.check(key)));
  }
}

let cached: FileStorage | undefined;
export function getStorage(): FileStorage {
  cached ??= env().STORAGE_DRIVER === "db" ? new DatabaseStorage() : new LocalDiskStorage(path.resolve(/* turbopackIgnore: true */ env().UPLOAD_DIR));
  return cached;
}
/** Yalnızca testler: depolamayı değiştirir. */
export const __setStorageForTests = (s: FileStorage | undefined) => { cached = s; };
