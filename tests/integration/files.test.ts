import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { DatabaseStorage, LocalDiskStorage } from "@/modules/files/storage";
import { deleteFile, openFile, storeUpload, type StoreInput } from "@/modules/files/service";
import { actorOf, grant, makeEvent, makeUser } from "../fixtures/identity";
import { MemoryStorage, pdf, png } from "../fixtures/files";

const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;
const input = (eventId: string | null, over: Partial<StoreInput> = {}): StoreInput => ({
  purpose: "transcript", eventId, data: pdf(), name: "transkript.pdf", allowed: ["pdf", "png", "jpeg"], maxBytes: 10 * 1024 * 1024, ...over,
});

async function setup() {
  const admin = await makeUser("admin@example.edu.tr", { admin: true });
  const owner = await makeUser("aday@example.edu.tr");
  const reviewer = await makeUser("org@example.edu.tr");
  const otherOrg = await makeUser("org2@example.edu.tr");
  const stranger = await makeUser("yabanci@example.edu.tr");
  const e1 = await makeEvent("e1");
  const e2 = await makeEvent("e2");
  await grant(admin.id, reviewer.id, e1.id, "organizer");
  await grant(admin.id, otherOrg.id, e2.id, "organizer");
  return { admin: await actorOf(admin.id), owner: await actorOf(owner.id), reviewer: await actorOf(reviewer.id), otherOrg: await actorOf(otherOrg.id), stranger: await actorOf(stranger.id), e1, storage: new MemoryStorage() };
}

describe("yükleme ve meta veri", () => {
  it("geçerli dosya içerikten türü tespit edilip kaydedilir; depo anahtarı UUID, ad yalnızca metin", async () => {
    const { owner, e1, storage } = await setup();
    const f = await storeUpload(owner, input(e1.id, { name: "../../evil/ad.pdf" }), storage);
    expect(f).toMatchObject({ detectedType: "pdf", mimeType: "application/pdf", originalName: "ad.pdf", ownerUserId: owner.userId });
    expect(storage.map.has(f.storageKey)).toBe(true);
    expect(f.storageKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("zararlı dosya reddedilir: depoya da veritabanına da hiçbir şey yazılmaz", async () => {
    const { owner, e1, storage } = await setup();
    expect((await code(storeUpload(owner, input(e1.id, { data: pdf("/JavaScript (x)") }), storage)))?.code).toBe("validation");
    expect(storage.map.size).toBe(0);
    expect((await db().execute(sql`select count(*)::int as n from files`)).rows[0]).toMatchObject({ n: 0 });
  });

  it("veritabanı kısıtları: geçersiz amaç/tür/sha256/boyut doğrudan yazılsa da reddedilir", async () => {
    const { owner, e1 } = await setup();
    const base = { o: owner.userId, e: e1.id };
    const ins = (purpose: string, type: string, size: number, sha: string) => db().execute(sql`insert into files (owner_user_id, event_id, purpose, original_name, detected_type, mime_type, size_bytes, sha256, storage_key) values (${base.o}, ${base.e}, ${purpose}, 'a.pdf', ${type}, 'application/pdf', ${size}, ${sha}, gen_random_uuid())`);
    const sha = "a".repeat(64);
    await expect(ins("hack", "pdf", 10, sha)).rejects.toThrow();
    await expect(ins("transcript", "exe", 10, sha)).rejects.toThrow();
    await expect(ins("transcript", "pdf", 0, sha)).rejects.toThrow();
    await expect(ins("transcript", "pdf", 200_000_000, sha)).rejects.toThrow();
    await expect(ins("transcript", "pdf", 10, "zz")).rejects.toThrow();
    await expect(ins("transcript", "pdf", 10, sha)).resolves.toBeDefined();
  });
});

describe("kabul 06: başkasının transkriptine erişim engellenir", () => {
  it("yalnızca sahibi ve O ETKİNLİĞİN yetkilisi (organizatör) / yönetici açabilir; diğerleri 404", async () => {
    const { admin, owner, reviewer, otherOrg, stranger, e1, storage } = await setup();
    const f = await storeUpload(owner, input(e1.id), storage);
    expect((await openFile(owner, f.id, storage)).data.equals(pdf())).toBe(true);
    expect((await openFile(reviewer, f.id, storage)).file.id).toBe(f.id);
    expect((await openFile(admin, f.id, storage)).file.id).toBe(f.id);
    expect((await code(openFile(stranger, f.id, storage)))?.code).toBe("not_found");
    expect((await code(openFile(otherOrg, f.id, storage)))?.code).toBe("not_found"); // başka etkinliğin organizatörü
    expect((await code(openFile(owner, "00000000-0000-0000-0000-000000000000", storage)))?.code).toBe("not_found"); // yok = yetkisiz
    expect((await code(openFile(owner, "../../etc/passwd", storage)))?.code).toBe("not_found");
  });

  it("yetkilinin görüntülemesi denetim kaydına işlenir; sahibinin kendi görüntülemesi işlenmez; kayıtta dosya adı yok", async () => {
    const { owner, reviewer, e1, storage } = await setup();
    const f = await storeUpload(owner, input(e1.id, { name: "ayse-yilmaz-transkript.pdf" }), storage);
    await openFile(owner, f.id, storage);
    await openFile(reviewer, f.id, storage);
    const rows = (await db().execute(sql`select action, actor_user_id, metadata from audit_log where action = 'file.view'`)).rows as Array<{ actor_user_id: string }>;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.actor_user_id).toBe(reviewer.userId);
    expect(JSON.stringify((await db().execute(sql`select * from audit_log`)).rows)).not.toContain("ayse-yilmaz");
  });

  it("etkinliksiz dosyaya sahibi dışında (sistem yöneticisi hariç) kimse erişemez", async () => {
    const { owner, reviewer, storage } = await setup();
    const f = await storeUpload(owner, input(null), storage);
    expect((await code(openFile(reviewer, f.id, storage)))?.code).toBe("not_found");
  });

  it("depoda içerik değiştirilmişse (bütünlük) sunulmaz", async () => {
    const { owner, e1, storage } = await setup();
    const f = await storeUpload(owner, input(e1.id), storage);
    storage.map.set(f.storageKey, Buffer.from("%PDF-1.4 oynanmis\n%%EOF"));
    expect((await code(openFile(owner, f.id, storage)))?.code).toBe("not_found");
  });
});

describe("silme ve kota", () => {
  it("sahibi/yetkili siler: içerik depodan gerçekten gider, sonra erişilemez", async () => {
    const { owner, stranger, e1, storage } = await setup();
    const f = await storeUpload(owner, input(e1.id), storage);
    expect((await code(deleteFile(stranger, f.id, storage)))?.code).toBe("not_found");
    await deleteFile(owner, f.id, storage);
    expect(storage.map.size).toBe(0);
    expect((await code(openFile(owner, f.id, storage)))?.code).toBe("not_found");
  });

  it("kullanıcı kotası aşılamaz; reddedilen yüklemenin içeriği depodan temizlenir; silinen yer geri kazanılır", async () => {
    const { owner, e1, storage } = await setup();
    process.env.UPLOAD_USER_QUOTA_MB = "1";
    try {
      const { __resetEnvForTests } = await import("@/lib/env");
      __resetEnvForTests();
      const big = (n: number) => input(e1.id, { data: png(n), name: "a.png" });
      const first = await storeUpload(owner, big(600 * 1024), storage);
      expect((await code(storeUpload(owner, big(600 * 1024), storage)))?.code).toBe("validation");
      expect(storage.map.size).toBe(1); // reddedilenin içeriği geri alındı
      await deleteFile(owner, first.id, storage);
      await storeUpload(owner, big(600 * 1024), storage); // yer açıldı
    } finally {
      delete process.env.UPLOAD_USER_QUOTA_MB;
      (await import("@/lib/env")).__resetEnvForTests();
    }
  });

  it("eşzamanlı yüklemeler kotayı birlikte aşamaz", async () => {
    const { owner, e1, storage } = await setup();
    process.env.UPLOAD_USER_QUOTA_MB = "1";
    try {
      (await import("@/lib/env")).__resetEnvForTests();
      const results = await Promise.all(Array.from({ length: 6 }, () => storeUpload(owner, input(e1.id, { data: png(400 * 1024), name: "a.png" }), storage).then(() => "ok", () => "red")));
      expect(results.filter((r) => r === "ok")).toHaveLength(2); // 2 × ~400 KB ≤ 1 MB < 3 × ~400 KB
      expect(storage.map.size).toBe(2);
    } finally {
      delete process.env.UPLOAD_USER_QUOTA_MB;
      (await import("@/lib/env")).__resetEnvForTests();
    }
  });
});

describe("yerel disk deposu", () => {
  let dir: string | undefined;
  afterAll(async () => { if (dir) await rm(dir, { recursive: true, force: true }); });

  it("yazar/okur/siler; var olan anahtarın üzerine yazmaz; UUID olmayan anahtarı (yol geçişi) reddeder", async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "gj-store-"));
    const s = new LocalDiskStorage(dir);
    const key = "0a1b2c3d-0000-4000-8000-000000000001";
    await s.put(key, Buffer.from("x"));
    expect((await s.get(key)).toString()).toBe("x");
    await expect(s.put(key, Buffer.from("y"))).rejects.toThrow(); // wx
    expect((await s.get(key)).toString()).toBe("x");
    for (const bad of ["../../etc/passwd", "..%2f..", "a/b", "", `${key}/../x`, "0a1b2c3d-0000-4000-8000-00000000000"]) {
      await expect(s.get(bad), bad).rejects.toThrow();
      await expect(s.put(bad, Buffer.from("z")), bad).rejects.toThrow();
    }
    await s.delete(key);
    await expect(s.get(key)).rejects.toThrow();
    expect(await readdir(dir)).toEqual(["0a"]); // kökün dışına hiçbir şey yazılmadı
  });
});

describe("veritabanı deposu (Vercel)", () => {
  it("diskle aynı davranır: ikili içeriği bozmaz, üzerine yazmaz, UUID olmayan anahtarı reddeder, silineni bulmaz", async () => {
    const s = new DatabaseStorage();
    const key = "0a1b2c3d-0000-4000-8000-000000000002";
    const data = Buffer.from([0, 255, 0x25, 0x50, 0, 10]);
    await s.put(key, data);
    expect((await s.get(key)).equals(data)).toBe(true);
    await expect(s.put(key, Buffer.from("y"))).rejects.toThrow();
    expect((await s.get(key)).equals(data)).toBe(true);
    await expect(s.get("../../etc/passwd")).rejects.toThrow("Geçersiz");
    await s.delete(key);
    await expect(s.get(key)).rejects.toThrow();
  });
});
