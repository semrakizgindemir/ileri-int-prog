import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { can, type Action, type Actor } from "../identity/authorization";
import { inspectFile, type DetectedType } from "./inspect";
import * as repo from "./repo";
import type { FILE_PURPOSES } from "./schema";
import { getStorage, newStorageKey, type FileStorage } from "./storage";

type Purpose = (typeof FILE_PURPOSES)[number];

// Amaç → sahibi dışında kimin erişebileceği (etkinlik kapsamlı eylem). Yeni dosya amacı buraya satır ekler.
const REVIEWER_ACTION: Record<Purpose, Action> = { transcript: "application.review", media: "media.moderate", public_image: "event.manage" };

export type StoreInput = { purpose: Purpose; eventId: string | null; data: Buffer; name: string; allowed: readonly DetectedType[]; maxBytes: number };

/**
 * Doğrula → depoya yaz → meta veriyi işlemle kaydet. Kayıt başarısız olursa depodaki içerik geri alınır (artık dosya kalmaz).
 * Kota kontrolü kullanıcı başına danışma kilidi altındadır: eşzamanlı yüklemeler kotayı birlikte aşamaz.
 */
export async function storeUpload(actor: Actor, input: StoreInput, storage: FileStorage = getStorage()) {
  const info = inspectFile(input.data, { name: input.name, allowed: input.allowed, maxBytes: input.maxBytes });
  const key = newStorageKey();
  await storage.put(key, input.data);
  try {
    return await db().transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`files:${actor.userId}`}, 0))`);
      const quota = env().UPLOAD_USER_QUOTA_MB * 1024 * 1024;
      if ((await repo.usedBytes(actor.userId, tx)) + info.size > quota) throw validationError("Dosya depolama kotanız doldu.");
      const row = await repo.insert({
        ownerUserId: actor.userId, eventId: input.eventId, purpose: input.purpose, originalName: info.safeName,
        detectedType: info.type, mimeType: info.mime, sizeBytes: info.size, sha256: info.sha256, storageKey: key,
      }, tx);
      await recordAudit({ actorUserId: actor.userId, action: "file.upload", resourceType: "file", resourceId: row.id, eventId: input.eventId ?? undefined, metadata: { purpose: input.purpose, size: info.size } }, tx);
      return row;
    });
  } catch (e) {
    await storage.delete(key).catch(() => undefined);
    throw e;
  }
}

/** Sahibi veya amaca uygun yetkili (etkinlik kapsamlı) erişebilir; diğer herkes için 404 — dosyanın varlığı sızmaz. */
async function loadAuthorized(actor: Actor, fileId: string) {
  const file = /^[0-9a-f-]{36}$/i.test(fileId) ? await repo.findActive(fileId) : undefined;
  if (!file) throw notFound();
  const owner = file.ownerUserId === actor.userId;
  if (!owner && !(file.eventId && can(actor, REVIEWER_ACTION[file.purpose as Purpose], { eventId: file.eventId }))) throw notFound();
  return { file, owner };
}

export async function openFile(actor: Actor, fileId: string, storage: FileStorage = getStorage()) {
  const { file, owner } = await loadAuthorized(actor, fileId);
  const data = await storage.get(file.storageKey).catch(() => { throw notFound(); });
  if (createHash("sha256").update(data).digest("hex") !== file.sha256) throw notFound(); // depoda bozulma/oynama
  if (!owner) await recordAudit({ actorUserId: actor.userId, action: "file.view", resourceType: "file", resourceId: file.id, eventId: file.eventId ?? undefined, metadata: { purpose: file.purpose } });
  return { file, data };
}

/** Başka modülün (başvuru) dosyayı kullanmadan önce sahiplik/amaç/etkinlik doğrulaması. Başkasının veya yanlış amaçlı dosya = 404. */
export async function assertOwnedFile(actor: Actor, fileId: unknown, want: { purpose: Purpose; eventId: string }) {
  const file = typeof fileId === "string" && /^[0-9a-f-]{36}$/i.test(fileId) ? await repo.findActive(fileId) : undefined;
  if (!file || file.ownerUserId !== actor.userId || file.purpose !== want.purpose || file.eventId !== want.eventId) throw notFound("Yüklenen dosya bulunamadı.");
  return file;
}

export async function deleteFile(actor: Actor, fileId: string, storage: FileStorage = getStorage()) {
  const { file } = await loadAuthorized(actor, fileId);
  await db().transaction(async (tx) => {
    await repo.markDeleted(file.id, tx);
    await recordAudit({ actorUserId: actor.userId, action: "file.delete", resourceType: "file", resourceId: file.id, eventId: file.eventId ?? undefined, metadata: { purpose: file.purpose } }, tx);
  });
  await storage.delete(file.storageKey); // içerik gerçekten silinir (kişisel veri saklama politikası)
}

/** Sistem/cron temizliği (yetim veya saklama süresi dolan dosyalar): yumuşak sil + depodan kaldır + denetim kaydı. */
export const listActiveFilesOlderThan = (purpose: Purpose, cutoff: Date, limit = 200) => repo.listActiveOlderThan(purpose, cutoff, limit);

export async function purgeSystemFile(fileId: string, reason: string, storage: FileStorage = getStorage()) {
  const deleted = await db().transaction(async (tx) => {
    const row = await repo.markDeleted(fileId, tx);
    if (!row) return null;
    await recordAudit({ actorUserId: null, action: "file.purge", resourceType: "file", resourceId: row.id, eventId: row.eventId ?? undefined, metadata: { purpose: row.purpose, reason } }, tx);
    return row;
  });
  if (deleted) await storage.delete(deleted.storageKey).catch(() => undefined);
  return !!deleted;
}

/**
 * Satır içi gösterilebilen görsel (yalnızca PNG/JPEG; transkript asla). Kimin görebileceğine ÇAĞIRAN karar verir:
 * `public_image` herkese açık, `media` albüm görünürlüğüne bağlı.
 */
export async function readImage(fileId: string, storage: FileStorage = getStorage()) {
  const file = /^[0-9a-f-]{36}$/i.test(fileId) ? await repo.findActive(fileId) : undefined;
  if (!file || file.purpose === "transcript" || (file.detectedType !== "png" && file.detectedType !== "jpeg")) return null;
  const load = () => storage.get(file.storageKey).catch(() => null);
  return { file, load };
}
