import type { FileStorage } from "@/modules/files/storage";

// SENTETİK, çalıştırılamaz minimal dosyalar (gerçek transkript değil).
export const pdf = (extra = "") => Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog ${extra} >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`, "latin1");
export const png = (padding = 0) => Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(padding, 7),
  Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]),
]);
export const jpeg = () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);
export const exe = () => Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]);

/** Bellekte depo: testler diske yazmaz. */
export class MemoryStorage implements FileStorage {
  readonly map = new Map<string, Buffer>();
  async put(key: string, data: Buffer) { if (this.map.has(key)) throw new Error("var"); this.map.set(key, data); }
  async get(key: string) { const v = this.map.get(key); if (!v) throw new Error("yok"); return v; }
  async delete(key: string) { this.map.delete(key); }
}
