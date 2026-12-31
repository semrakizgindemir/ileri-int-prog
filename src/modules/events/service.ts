import { db, isUniqueViolation } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { can, type Actor } from "../identity/authorization";
import { countMembers } from "../identity/service";
import { eventProgress } from "./progress";
import * as repo from "./repo";
import { isSettingKey, SETTINGS, type SettingKey, type SettingValue } from "./settings-catalog";
import { createEventSchema, eventInfoSchema, themeSchema } from "./validation";

export const getEventBySlug = (slug: string) => repo.findBySlug(slug);
export const getEventsByIds = (ids: string[]) => repo.findByIds(ids);
export const listPublishedEvents = async () => (await repo.listPublic()).filter((e) => e.status === "published");

const firstIssue = (e: { issues: Array<{ message: string }> }) => validationError(e.issues[0]!.message);

// ---------------------------------------------------------------- etkinlik
export async function listEventsForAdmin(actor: Actor) {
  if (!can(actor, "event.create")) throw forbidden();
  return repo.listAll();
}

export async function createEvent(actor: Actor, input: unknown) {
  if (!can(actor, "event.create")) throw forbidden();
  const p = createEventSchema.safeParse(input);
  if (!p.success) throw firstIssue(p.error);
  const { copyFromId, ...data } = p.data;
  if (copyFromId && !can(actor, "event.manage", { eventId: copyFromId })) throw notFound();
  try {
    return await db().transaction(async (tx) => {
      const e = await repo.insert(data, tx);
      if (copyFromId) await repo.copyConfiguration(copyFromId, e.id, actor.userId, tx);
      await recordAudit({ actorUserId: actor.userId, action: "event.create", resourceType: "event", resourceId: e.id, eventId: e.id, metadata: { slug: e.slug } }, tx);
      return e;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu adresle bir etkinlik zaten var.");
    throw e;
  }
}

/** Yönetici (organizatör/yönetici) her durumda; herkes yalnızca yayındaki/arşivdeki etkinliği görür. Taslak = 404. */
export async function getViewableEvent(actor: Actor | null, slug: string) {
  const e = await repo.findBySlug(slug);
  if (!e) return null;
  if (e.status !== "draft") return e;
  return can(actor, "event.manage", { eventId: e.id }) ? e : null;
}

export async function getEventForManager(actor: Actor, slug: string) {
  const e = await repo.findBySlug(slug);
  if (!e || !can(actor, "event.manage", { eventId: e.id })) throw notFound();
  return e;
}

/**
 * Arşivlenmiş etkinlikte veri değiştirilmesini engeller (PDF 18, Faz 8.1).
 * Yazma servislerinin başında çağrılır; arşivli etkinlik salt-okunurdur.
 */
export async function assertNotArchived(eventId: string): Promise<void> {
  const ev = await repo.findById(eventId);
  if (ev?.status === "archived") {
    throw conflict("Arşivlenmiş etkinlikte değişiklik yapılamaz.");
  }
}

export async function updateEvent(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = eventInfoSchema.safeParse(input);
  if (!p.success) throw firstIssue(p.error);
  const row = await db().transaction(async (tx) => {
    const r = await repo.update(eventId, p.data, tx);
    if (r) await recordAudit({ actorUserId: actor.userId, action: "event.update", resourceType: "event", resourceId: eventId, eventId, metadata: { status: p.data.status } }, tx);
    return r;
  });
  if (!row) throw notFound();
  return row;
}

// ---------------------------------------------------------------- ayarlar (kontenjan, eşik, … — kodda sabit değer yok)
export type SettingView = {
  key: SettingKey; group: string; label: string; value: number | string; isDefault: boolean;
  options?: ReadonlyArray<readonly [string, string]>;
};

export async function getSettings(actor: Actor, eventId: string): Promise<SettingView[]> {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  const stored = new Map((await repo.listSettings(eventId)).map((r) => [r.key, r.value]));
  return (Object.keys(SETTINGS) as SettingKey[]).map((key) => {
    const def = SETTINGS[key];
    const parsed = stored.has(key) ? def.schema.safeParse(stored.get(key)) : null;
    const options = "options" in def ? def.options : undefined;
    return { key, group: def.group, label: def.label, value: parsed?.success ? parsed.data : def.default, isDefault: !parsed?.success, options };
  });
}

const UPLOAD_LIMITS: ReadonlySet<SettingKey> = new Set(["upload.transcript_max_mb", "upload.game_max_mb", "upload.media_max_mb"]);

/** Vercel 4,5 MB'tan büyük isteği uygulamaya hiç ulaştırmaz; kullanıcı anlaşılır hatayı bizden görsün diye sınır orada 4 MB'a iner. */
function settingValue<K extends SettingKey>(key: K, value: unknown): SettingValue<K> {
  const v = process.env.VERCEL && UPLOAD_LIMITS.has(key) ? Math.min(Number(value), 4) : value;
  return v as SettingValue<K>;
}

/** Diğer modüllerin (başvuru, seçim, yoklama…) okuma noktası. Kayıt yoksa/bozuksa katalog varsayılanı. */
export async function getSetting<K extends SettingKey>(eventId: string, key: K): Promise<SettingValue<K>> {
  const row = await repo.getSetting(eventId, key);
  const parsed = row ? SETTINGS[key].schema.safeParse(row.value) : null;
  return settingValue(key, parsed?.success ? parsed.data : SETTINGS[key].default);
}

/** Tüm etkinlik ayarlarını TEK sorguda okur (N+1 önleme — özellikle seçim/rapor sıcak yollarında). */
export async function getSettingsSnapshot(eventId: string) {
  const stored = new Map((await repo.listSettings(eventId)).map((r) => [r.key, r.value]));
  return function read<K extends SettingKey>(key: K): SettingValue<K> {
    const parsed = stored.has(key) ? SETTINGS[key].schema.safeParse(stored.get(key)) : null;
    return settingValue(key, parsed?.success ? parsed.data : SETTINGS[key].default);
  };
}

export async function updateSettings(actor: Actor, eventId: string, values: Record<string, unknown>) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const clean: Array<[SettingKey, number | string]> = [];
  for (const [key, raw] of Object.entries(values)) {
    if (!isSettingKey(key)) throw validationError("Bilinmeyen ayar.");
    const p = SETTINGS[key].schema.safeParse(raw);
    if (!p.success) throw validationError(`${SETTINGS[key].label}: geçerli bir değer girin.`);
    clean.push([key, p.data]);
  }
  await db().transaction(async (tx) => {
    for (const [key, value] of clean) await repo.upsertSetting({ eventId, key, value, updatedBy: actor.userId }, tx);
    await recordAudit({ actorUserId: actor.userId, action: "event.settings_update", resourceType: "event", resourceId: eventId, eventId, metadata: Object.fromEntries(clean) }, tx);
  });
}

// ---------------------------------------------------------------- tema
export const DEFAULT_THEME = { palette: "yagmur", font: "pixel", homeLayout: "classic", heroTitle: null, logoUrl: null, coverUrl: null, backgroundUrl: null } as const;

export async function getTheme(eventId: string) {
  const t = await repo.getTheme(eventId);
  return t ? { palette: t.palette, font: t.font, homeLayout: t.homeLayout, heroTitle: t.heroTitle, logoUrl: t.logoUrl, coverUrl: t.coverUrl, backgroundUrl: t.backgroundUrl } : { ...DEFAULT_THEME };
}

export async function updateTheme(actor: Actor, eventId: string, input: unknown, action = "event.theme_update") {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  const ev = await repo.findById(eventId);
  if (!ev) throw notFound();
  if (ev.status === "archived") throw conflict("Arşivlenmiş etkinliğin teması değiştirilemez.");
  const p = themeSchema.safeParse(input);
  if (!p.success) throw firstIssue(p.error);
  await db().transaction(async (tx) => {
    await repo.upsertTheme(eventId, p.data, tx);
    await repo.insertThemeVersion({ eventId, createdBy: actor.userId, ...p.data }, tx); // geçmiş korunur (PDF 02)
    await recordAudit({ actorUserId: actor.userId, action, resourceType: "event", resourceId: eventId, eventId, metadata: { palette: p.data.palette, font: p.data.font } }, tx);
  });
}

export async function listThemeHistory(actor: Actor, eventId: string) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  return repo.listThemeVersions(eventId);
}

/** Eski sürümün değerleriyle YENİ bir sürüm ekler (geçmiş silinmez/değişmez). Sürüm başka etkinliğe aitse 404 (IDOR). */
export async function restoreTheme(actor: Actor, eventId: string, versionId: number) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  const v = Number.isInteger(versionId) ? await repo.getThemeVersion(versionId) : undefined;
  if (!v || v.eventId !== eventId) throw notFound();
  return updateTheme(actor, eventId, { palette: v.palette, font: v.font, homeLayout: v.homeLayout, heroTitle: v.heroTitle ?? "", logoUrl: v.logoUrl ?? "", coverUrl: v.coverUrl ?? "", backgroundUrl: v.backgroundUrl ?? "" }, "event.theme_restore");
}

// ---------------------------------------------------------------- başvuru penceresi
export type ApplicationWindow = { open: boolean; reason: "open" | "not_published" | "not_started" | "closed"; opensAt: Date | null; closesAt: Date | null };

/**
 * Başvuru ne zaman açık? Yayında olmalı; başvuru aşamasının başlangıcı (varsa) geçmiş, "son başvuru" henüz geçmemiş olmalı.
 * Sunucu saatiyle (Clock) hesaplanır: istemcinin saatine güvenilmez.
 */
export async function getApplicationWindow(eventId: string, clock: Clock = systemClock): Promise<ApplicationWindow> {
  const e = await repo.findById(eventId);
  const stage = (await repo.listStages(eventId)).find((s) => s.kind === "application");
  const opensAt = stage?.startsAt ?? null;
  const closesAt = e?.applicationDeadline ?? null;
  const now = clock.now();
  if (!e || e.status !== "published" || !closesAt) return { open: false, reason: "not_published", opensAt, closesAt };
  if (opensAt && now < opensAt) return { open: false, reason: "not_started", opensAt, closesAt };
  if (now > closesAt) return { open: false, reason: "closed", opensAt, closesAt };
  return { open: true, reason: "open", opensAt, closesAt };
}

// ---------------------------------------------------------------- süreç (panel parkuru)
/** Aşama tarihleriyle süreç hesabı. Sonuç açıklandı bilgisi jüri modülünden gelir (çağıran verir). */
export async function getEventProgress(
  event: { id: string; status: "draft" | "published" | "archived"; applicationDeadline: Date | null; startsAt: Date | null; endsAt: Date | null },
  resultsAnnounced: boolean,
  clock: Clock = systemClock,
) {
  return eventProgress({ ...event, stages: await repo.listStages(event.id), resultsAnnounced }, clock.now());
}

// ---------------------------------------------------------------- ana sayfa verisi (herkese açık; taslak asla dönmez)
export async function getLandingData(clock: Clock = systemClock) {
  const now = clock.now();
  const pub = await repo.listPublic();
  const published = pub.filter((e) => e.status === "published");
  const upcoming = published.filter((e) => e.startsAt && e.startsAt >= now).sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime());
  const next = upcoming[0] ?? published[0] ?? null; // gelecek yoksa en son yayın
  const ids = pub.map((e) => e.id);
  const [participants, instructors] = await Promise.all([countMembers("participant", ids), countMembers("instructor", ids)]);
  return {
    next,
    archive: pub.filter((e) => e.status === "archived"),
    stats: { events: pub.length, participants, instructors },
  };
}
