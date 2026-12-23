import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isImageUrl } from "@/lib/image-url";
import { conflict, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getSetting } from "../events/service";
import { getStorage, newStorageKey, type FileStorage } from "../files/storage";
import { can, type Actor } from "../identity/authorization";
import { getEffectiveDeadline } from "../jam/service";
import { isActiveTeamMember } from "../teams/service";
import { extractAndValidateHtml5Zip, validateGameEntryPath } from "./html5-zip";
import { signGamePreviewToken, verifyGamePreviewToken } from "./preview-token";
import * as repo from "./repo";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const optional = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter.`).transform((v) => v || null).optional().default(null);
const httpsLink = (label: string) => z.string().trim().max(500).transform((v) => v || null)
  .refine((v) => v === null || /^https:\/\/\S+$/.test(v), `${label} https:// ile başlamalı.`).optional().default(null);

const gameSchema = z.object({
  title: z.string().trim().min(2, "Oyun adı en az 2 karakter olmalı.").max(80),
  description: z.string().trim().min(5, "Açıklama en az 5 karakter olmalı.").max(2000),
  genre: z.string().trim().max(40).transform((v) => v || null).optional().default(null),
  engine: z.string().trim().max(40).transform((v) => v || null).optional().default(null),
  githubUrl: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null)
    .refine((v) => v === null || /^https:\/\/github\.com\/[^\s]+$/.test(v), "GitHub adresi https://github.com/… biçiminde olmalı.")
    .optional()
    .default(null),
  technologies: optional(300),
  howToPlay: optional(2000),
  memberTasks: optional(1000),
  coverUrl: z.string().trim().transform((v) => v || null).refine((v) => v === null || isImageUrl(v), "Kapak için bir görsel yükleyin.").optional().default(null),
  screenshots: z.array(z.string().refine(isImageUrl, "Ekran görüntüsü için bir görsel yükleyin.")).max(6, "En fazla 6 ekran görüntüsü.").optional().default([]),
  videoUrl: httpsLink("Tanıtım videosu"),
  downloadUrl: httpsLink("İndirme bağlantısı"),
}).strict();

type BundleManifest = { files: Record<string, { key: string; mime: string }> };

function makeSlug(title: string): string {
  const base = title
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "oyun";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

async function assertWithinDeadline(eventId: string, clock: Clock) {
  const dl = await getEffectiveDeadline(eventId);
  if (dl.effectiveDeadline && clock.now() > dl.effectiveDeadline) {
    throw conflict("Teslim süresi doldu; artık değişiklik veya yeni teslim yapılamaz.");
  }
}

async function assertActiveTeam(actor: Actor, eventId: string, teamId: string) {
  if (!can(actor, "submission.access", { eventId })) throw notFound();
  if (!(await isActiveTeamMember(actor.userId, teamId))) throw notFound();
}

/** Oyun kaydı oluştur veya güncelle (kabul 12 & 13: aktif takım üyesi + teslim süresi içinde). */
export async function upsertGame(actor: Actor, eventId: string, teamId: string, input: unknown, clock: Clock = systemClock) {
  await assertActiveTeam(actor, eventId, teamId);
  await assertNotArchived(eventId);
  await assertWithinDeadline(eventId, clock);
  const p = gameSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);

  return db().transaction(async (tx) => {
    const existing = await repo.findGameByTeam(eventId, teamId, tx);
    if (existing) {
      const updated = await repo.updateGame(existing.id, p.data, tx);
      await recordAudit({ actorUserId: actor.userId, action: "submission.game_update", resourceType: "game", resourceId: existing.id, eventId }, tx);
      return updated!;
    }
    const created = await repo.insertGame({ eventId, teamId, slug: makeSlug(p.data.title), ...p.data }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "submission.game_create", resourceType: "game", resourceId: created.id, eventId }, tx);
    return created;
  });
}

/**
 * Sürümlü HTML5 oyun teslimi (PDF 12 & 24; kabul 12, 13, 23).
 * ZIP güvenli açılır, her dosya ayrı UUID anahtarla `FileStorage`'a yazılır, manifest UUID'si `storagePrefix`'e kaydedilir.
 */
export async function uploadHtml5Version(
  actor: Actor,
  eventId: string,
  teamId: string,
  input: { zipData: Buffer; notes?: string },
  clock: Clock = systemClock,
  storage: FileStorage = getStorage(),
) {
  await assertActiveTeam(actor, eventId, teamId);
  await assertNotArchived(eventId);
  await assertWithinDeadline(eventId, clock);

  const game = await repo.findGameByTeam(eventId, teamId);
  if (!game) throw validationError("Önce oyun kaydını oluşturun.");

  const maxMb = await getSetting(eventId, "upload.game_max_mb");
  if (input.zipData.length > maxMb * 1024 * 1024) {
    throw validationError(`Oyun paketi en fazla ${maxMb} MB olabilir.`);
  }

  const parsed = extractAndValidateHtml5Zip(input.zipData);
  if (!parsed.ok) throw validationError(parsed.error);

  const writtenKeys: string[] = [];
  const manifest: BundleManifest = { files: {} };
  const manifestKey = newStorageKey();

  try {
    for (const f of parsed.files) {
      const key = newStorageKey();
      await storage.put(key, f.data);
      writtenKeys.push(key);
      manifest.files[f.path] = { key, mime: f.mime };
    }
    await storage.put(manifestKey, Buffer.from(JSON.stringify(manifest), "utf8"));
    writtenKeys.push(manifestKey);

    return await db().transaction(async (tx) => {
      await repo.lockGame(game.id, tx);
      const versionNo = await repo.nextVersionNo(game.id, tx);
      const ver = await repo.insertVersion(
        {
          gameId: game.id,
          versionNo,
          kind: "html5",
          notes: input.notes?.trim().slice(0, 1000) || null,
          entryPath: "index.html",
          storagePrefix: manifestKey,
          fileCount: parsed.files.length,
          totalBytes: parsed.totalBytes,
          buildStatus: "ready",
          createdBy: actor.userId,
        },
        tx,
      );
      await recordAudit({ actorUserId: actor.userId, action: "submission.version_upload", resourceType: "game_version", resourceId: ver.id, eventId, metadata: { versionNo, files: parsed.files.length } }, tx);
      return ver;
    });
  } catch (e) {
    for (const k of writtenKeys) await storage.delete(k).catch(() => undefined);
    throw e;
  }
}

/** Jüriye gidecek sürümü kesinleştirir (kabul 13: süre sonrası engellenir; yalnızca `ready` sürüm). */
export async function finalizeGameVersion(actor: Actor, eventId: string, teamId: string, versionId: string, clock: Clock = systemClock) {
  await assertActiveTeam(actor, eventId, teamId);
  await assertNotArchived(eventId);
  await assertWithinDeadline(eventId, clock);
  if (!isUuid(versionId)) throw notFound();

  return db().transaction(async (tx) => {
    const game = await repo.findGameByTeam(eventId, teamId, tx);
    if (!game) throw notFound();
    await repo.lockGame(game.id, tx);
    const ver = await repo.findVersion(versionId, tx);
    if (!ver || ver.gameId !== game.id) throw notFound();
    if (ver.buildStatus !== "ready") throw validationError("Yalnızca hazır durumdaki sürümler kesinleştirilebilir.");

    const updated = await repo.updateGame(game.id, { finalVersionId: ver.id, status: "submitted" }, tx);
    await repo.insertFinalization({ gameId: game.id, versionId: ver.id, finalizedBy: actor.userId, finalizedAt: clock.now() }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "submission.finalize", resourceType: "game", resourceId: game.id, eventId, metadata: { versionId: ver.id, versionNo: ver.versionNo } }, tx);
    return updated!;
  });
}

/** Organizatör yayın onayı / reddi (PDF 12). */
export async function reviewGamePublication(actor: Actor, eventId: string, gameId: string, decision: "published" | "rejected", note?: string) {
  if (!can(actor, "submission.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!isUuid(gameId)) throw notFound();
  const game = await repo.findGameById(eventId, gameId);
  if (!game) throw notFound();
  if (decision === "published" && !game.finalVersionId) throw validationError("Kesinleştirilmiş sürümü olmayan oyun yayınlanamaz.");

  return db().transaction(async (tx) => {
    const updated = await repo.updateGame(game.id, { status: decision, reviewNote: note?.trim().slice(0, 500) || null }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "submission.publish_review", resourceType: "game", resourceId: game.id, eventId, metadata: { decision } }, tx);
    return updated!;
  });
}

export async function listGamesForEvent(actor: Actor, eventId: string) {
  if (!can(actor, "submission.access", { eventId })) throw notFound();
  return repo.listEventGames(eventId);
}

export async function getTeamSubmission(actor: Actor, eventId: string, teamId: string) {
  await assertActiveTeam(actor, eventId, teamId);
  const game = await repo.findGameByTeam(eventId, teamId);
  if (!game) return { game: null, versions: [] };
  const versions = await repo.listVersions(game.id);
  return { game, versions };
}

export async function getPublishedGamePage(slug: string) {
  const found = await repo.findPublishedGameBySlug(slug);
  if (!found) return null;
  const finalVersion = found.game.finalVersionId ? await repo.findVersion(found.game.finalVersionId) : null;
  return { ...found, finalVersion };
}

/** Herkese açık etkinlik vitrini için yalnızca `published` oyunları listeler. */
export async function listPublishedGamesForEvent(eventId: string) {
  const rows = await repo.listEventGames(eventId);
  return rows.filter((r) => r.game.status === "published");
}

async function readBundleAsset(storagePrefix: string, cleanPath: string, storage: FileStorage) {
  const manifestRaw = await storage.get(storagePrefix).catch(() => null);
  if (!manifestRaw) return null;
  const manifest = JSON.parse(manifestRaw.toString("utf8")) as BundleManifest;
  const entry = manifest.files[cleanPath];
  if (!entry) return null;
  const data = await storage.get(entry.key).catch(() => null);
  if (!data) return null;
  return { data, mime: entry.mime };
}

/**
 * İzole oyun origin'i (`/g/[versionId]/[...path]`) için güvenli dosya okuyucu (kabul 23).
 * Yalnızca `published` + `ready` sürümlerden, doğrulanmış göreli yollardan okur; yol geçişi → null (404).
 */
export async function readPublishedGameAsset(versionId: string, rawPath: string, storage: FileStorage = getStorage()) {
  if (!isUuid(versionId)) return null;
  const checked = validateGameEntryPath(rawPath);
  if (!checked.ok) return null;
  const found = await repo.findPublishedVersion(versionId);
  if (!found) return null;
  return readBundleAsset(found.version.storagePrefix, checked.cleanPath, storage);
}

/**
 * Yayın öncesi yetkili önizleme okuyucusu (`/g/p/[token]/[versionId]/[...path]`):
 * Organizatör, atanan jüri veya aktif takım üyesi için üretilmiş kısa ömürlü imzalı jetonla `ready` sürümü sunar.
 */
export async function readPreviewGameAsset(
  versionId: string,
  token: string,
  rawPath: string,
  storage: FileStorage = getStorage(),
  clock: Clock = systemClock,
) {
  if (!isUuid(versionId)) return null;
  if (!verifyGamePreviewToken(token, versionId, clock)) return null;
  const checked = validateGameEntryPath(rawPath);
  if (!checked.ok) return null;
  const found = await repo.findReadyVersion(versionId);
  if (!found) return null;
  return readBundleAsset(found.version.storagePrefix, checked.cleanPath, storage);
}

/** Sunucuda yetkisi doğrulanmış kullanıcılar için izole `GAME_ORIGIN` önizleme iframe URL'si üretir. */
export function buildGamePreviewUrl(versionId: string, entryPath: string | null = "index.html", clock: Clock = systemClock): string {
  const gameOrigin = new URL(env().GAME_ORIGIN).origin;
  const token = signGamePreviewToken(versionId, 1800, clock);
  return `${gameOrigin}/g/p/${token}/${versionId}/${entryPath ?? "index.html"}`;
}
