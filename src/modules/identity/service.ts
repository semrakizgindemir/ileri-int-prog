import { eq, lt, or } from "drizzle-orm";
import { db, isForeignKeyViolation, isUniqueViolation } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { conflict, forbidden, notFound, rateLimited, unauthenticated, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { events } from "../events/schema";
import { assertNotArchived } from "../events/service";
import { can, type Actor, type Role } from "./authorization";
import { hit, reset } from "./rate-limit";
import { assertNotDemoAccount } from "./demo";
import * as repo from "./repo";
import { eventMemberships, oneTimeTokens, rateLimits, sessions, users } from "./schema";
import { createSession, revokeAllSessions, revokeSessionByToken } from "./session";
import { looksLikeToken, newToken, sha256 } from "./tokens";
import { burnVerificationTime, hashPassword, verifyPassword } from "./password";
import { env } from "@/lib/env";
import { emailSchema, isAllowedStudentEmail, loginSchema, passwordSchema, profileSchema, roleSchema } from "./validation";

const GENERIC_LOGIN_ERROR = "E-posta veya parola hatalı.";
const GENERIC_TOKEN_ERROR = "Bağlantı geçersiz veya süresi dolmuş.";
const TOKEN_TTL_MS = { activation: 72 * 3600_000, password_reset: 3600_000 } as const;
const LOGIN_WINDOW_SEC = 15 * 60;

export type RequestContext = { ip?: string; userAgent?: string };

/** Oturumdan gelen kullanıcıyı yetki nesnesine çevirir (rol + etkinlik üyelikleri). */
export async function loadActor(userId: string) {
  const user = await repo.findUserById(userId);
  if (!user || !user.isActive) return null;
  const memberships = await repo.listMemberships(userId);
  const actor: Actor = { userId: user.id, isSystemAdmin: user.isSystemAdmin, memberships };
  return { actor, user: { id: user.id, email: user.email, fullName: user.fullName, phone: user.phone } };
}

// ---------------------------------------------------------------- giriş / çıkış
export async function login(input: unknown, ctx: RequestContext, clock: Clock = systemClock) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) throw unauthenticated(GENERIC_LOGIN_ERROR);
  const { email, password } = parsed.data;

  // Sayaçlar parola doğrulamasından ÖNCE atomik artırılır: paralel tahminle sınır aşılamaz.
  const emailKey = `login:email:${email}`;
  const [byIp, byEmail] = await Promise.all([
    hit(`login:ip:${ctx.ip ?? "unknown"}`, 30, LOGIN_WINDOW_SEC, clock),
    hit(emailKey, 8, LOGIN_WINDOW_SEC, clock),
  ]);
  if (!byIp.allowed || !byEmail.allowed) {
    throw rateLimited(`Çok fazla başarısız deneme. ${Math.ceil(Math.max(byIp.retryAfterSec, byEmail.retryAfterSec) / 60)} dakika sonra tekrar deneyin.`);
  }

  const user = await repo.findUserByEmail(email);
  let ok = false;
  if (user?.passwordHash && user.isActive) ok = await verifyPassword(user.passwordHash, password);
  else await burnVerificationTime(password);

  if (!ok || !user) {
    if (user) await recordAudit({ actorUserId: user.id, action: "auth.login_failed", resourceType: "user", resourceId: user.id });
    throw unauthenticated(GENERIC_LOGIN_ERROR);
  }

  await reset(emailKey, LOGIN_WINDOW_SEC, clock);
  const session = await createSession(user.id, ctx.userAgent, clock);
  await recordAudit({ actorUserId: user.id, action: "auth.login", resourceType: "user", resourceId: user.id });
  return { ...session, userId: user.id };
}

export async function logout(token: unknown, actorUserId?: string, clock: Clock = systemClock) {
  await revokeSessionByToken(token, clock);
  if (actorUserId) await recordAudit({ actorUserId, action: "auth.logout", resourceType: "user", resourceId: actorUserId });
}

// ---------------------------------------------------------------- hesap açma (kabul/seed gibi sistem akışları kullanır)
export async function createUser(input: { email: string; fullName: string; isSystemAdmin?: boolean }, actorUserId: string | null = null) {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) throw validationError("E-posta adresi geçersiz.");
  try {
    const user = await repo.insertUser({ ...input, email: email.data });
    await recordAudit({ actorUserId, action: "user.create", resourceType: "user", resourceId: user.id });
    return user;
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu e-posta ile kayıtlı bir hesap var."); // veritabanı kısıtı son söz
    throw e;
  }
}

// ---------------------------------------------------------------- öğrenci kaydı (BAÜN e-postası; doğrulama = aktivasyon bağlantısı)
/**
 * Kayıt yalnızca izinli alan adlarındaki e-postalarla yapılır; hesap, e-postadaki bağlantı kullanılınca (parola belirlenince)
 * doğrulanmış olur. Hesap var/yok AYNI sonucu verir (null): hesap sızıntısı yok. Aktivasyonu bekleyen hesap için bağlantı yenilenir.
 */
export async function registerStudent(input: { email: string; fullName: string }, ctx: RequestContext, clock: Clock = systemClock) {
  const email = emailSchema.safeParse(input.email);
  const name = profileSchema.shape.fullName.safeParse(input.fullName);
  if (!email.success) throw validationError("E-posta adresi geçersiz.");
  if (!name.success) throw validationError(name.error.issues[0]!.message);
  if (!isAllowedStudentEmail(email.data, env().ALLOWED_EMAIL_DOMAIN)) throw validationError("Kayıt yalnızca BAÜN e-posta adresleriyle yapılabilir.");
  if (!(await hit(`register:ip:${ctx.ip ?? "unknown"}`, 10, 3600, clock)).allowed) throw rateLimited();
  if (!(await hit(`register:email:${email.data}`, 3, 3600, clock)).allowed) return null; // sessizce yut

  const existing = await repo.findUserByEmail(email.data);
  if (existing) return existing.isActive && !existing.passwordHash ? { user: { id: existing.id, email: existing.email } } : null;
  try {
    const user = await repo.insertUser({ email: email.data, fullName: name.data });
    await recordAudit({ actorUserId: user.id, action: "user.register", resourceType: "user", resourceId: user.id });
    return { user: { id: user.id, email: user.email } };
  } catch (e) {
    if (isUniqueViolation(e)) return null; // eşzamanlı kayıt: kazanan gönderir
    throw e;
  }
}

// ---------------------------------------------------------------- aktivasyon / şifre sıfırlama (tek kullanımlık jeton)
export async function issueToken(userId: string, purpose: "activation" | "password_reset", clock: Clock = systemClock) {
  const { token, hash } = newToken();
  await db().transaction(async (tx) => {
    await repo.deleteUnusedTokens(userId, purpose, tx); // eski bağlantılar geçersiz kalır
    await repo.insertToken({ userId, purpose, tokenHash: hash, expiresAt: new Date(clock.now().getTime() + TOKEN_TTL_MS[purpose]) }, tx);
  });
  return token;
}

/**
 * Hesap var mı yok mu belli etmez: çağıran her durumda aynı yanıtı gösterir.
 * Dönen değer null değilse çağıran e-postayı kuyruğa yazar (jetonu KUYRUĞA YAZMAZ).
 */
export async function requestPasswordReset(emailInput: string, ctx: RequestContext, clock: Clock = systemClock) {
  const email = emailSchema.safeParse(emailInput);
  if (!email.success) return null;
  const byIp = await hit(`reset:ip:${ctx.ip ?? "unknown"}`, 10, 3600, clock);
  if (!byIp.allowed) throw rateLimited();
  const byEmail = await hit(`reset:email:${email.data}`, 3, 3600, clock);
  if (!byEmail.allowed) return null; // sessizce yut: e-posta bombardımanı ve hesap sızıntısı yok
  const user = await repo.findUserByEmail(email.data);
  if (!user || !user.isActive) return null;
  await recordAudit({ actorUserId: user.id, action: "auth.password_reset_requested", resourceType: "user", resourceId: user.id });
  return { user: { id: user.id, email: user.email } }; // jeton gönderim anında üretilir (notifications/templates)
}

export async function completeWithToken(purpose: "activation" | "password_reset", token: unknown, newPassword: string, clock: Clock = systemClock) {
  const pw = passwordSchema.safeParse(newPassword);
  if (!pw.success) throw validationError(pw.error.issues[0]!.message);
  if (!looksLikeToken(token)) throw validationError(GENERIC_TOKEN_ERROR);
  const passwordHash = await hashPassword(pw.data); // pahalı işlem transaction dışında

  const userId = await db().transaction(async (tx) => {
    const consumed = await repo.consumeToken(sha256(token), purpose, clock.now(), tx);
    if (!consumed) throw validationError(GENERIC_TOKEN_ERROR); // kullanılmış / süresi dolmuş / yanlış tür: hepsi aynı mesaj
    await repo.setPasswordHash(consumed.userId, passwordHash, tx);
    await revokeAllSessions(consumed.userId, undefined, clock, tx); // eski oturumlar düşer
    await recordAudit({ actorUserId: consumed.userId, action: purpose === "activation" ? "auth.activated" : "auth.password_reset", resourceType: "user", resourceId: consumed.userId }, tx);
    return consumed.userId;
  });
  return { userId };
}

export async function changePassword(actor: Actor, ctx: { sessionId: string }, current: string, next: string, clock: Clock = systemClock) {
  const pw = passwordSchema.safeParse(next);
  if (!pw.success) throw validationError(pw.error.issues[0]!.message);
  const user = await repo.findUserById(actor.userId);
  if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, current))) throw validationError("Mevcut parola hatalı.");
  assertNotDemoAccount(user.email);
  const passwordHash = await hashPassword(pw.data);
  await db().transaction(async (tx) => {
    await repo.setPasswordHash(user.id, passwordHash, tx);
    await revokeAllSessions(user.id, ctx.sessionId, clock, tx); // diğer cihazlardaki oturumlar kapanır
    await recordAudit({ actorUserId: user.id, action: "auth.password_changed", resourceType: "user", resourceId: user.id }, tx);
  });
}

// ---------------------------------------------------------------- profil, hesap durumu
export async function updateProfile(actor: Actor, targetUserId: string, input: unknown) {
  if (!can(actor, "profile.update", { ownerUserId: targetUserId })) throw notFound(); // başkasının profili: varlığı sızdırma
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error.issues[0]!.message);
  const row = await repo.updateProfile(targetUserId, { fullName: parsed.data.fullName, phone: parsed.data.phone || null });
  if (!row) throw notFound();
  await recordAudit({ actorUserId: actor.userId, action: "user.profile_update", resourceType: "user", resourceId: targetUserId });
  return row;
}

export async function setUserActive(actor: Actor, targetUserId: string, active: boolean, clock: Clock = systemClock) {
  if (!can(actor, "user.manage")) throw forbidden();
  if (!active && actor.userId === targetUserId) throw validationError("Kendi hesabını pasifleştiremezsin."); // yönetici kendini kilitlemesin
  if (!active) assertNotDemoAccount((await repo.findUserById(targetUserId))?.email ?? "");
  await db().transaction(async (tx) => {
    const row = await repo.setActive(targetUserId, active, tx);
    if (!row) throw notFound("Kullanıcı bulunamadı.");
    if (!active) await revokeAllSessions(targetUserId, undefined, clock, tx);
    await recordAudit({ actorUserId: actor.userId, action: active ? "user.activate" : "user.deactivate", resourceType: "user", resourceId: targetUserId }, tx);
  });
}

// ---------------------------------------------------------------- etkinlik üyeliği (çoklu organizatör, çoklu rol)
/**
 * Başvuru sahibine "başvuran" rolü (PDF 01). Rol hiçbir yetki açmaz; rol hedefli duyuruların adrese ulaşmasını sağlar.
 * Yetki denetimi yoktur: yalnızca başvuru servisi, kişinin KENDİ başvurusuyla aynı işlemde çağırır.
 */
export const addApplicantMembership = (userId: string, eventId: string, tx: Parameters<typeof repo.insertMembership>[1]) =>
  repo.insertMembership({ userId, eventId, role: "applicant" }, tx);

export async function assignMember(actor: Actor, input: { userId: string; eventId: string; role: Role }) {
  const role = roleSchema.safeParse(input.role);
  if (!role.success) throw validationError("Geçersiz rol.");
  if (!can(actor, "member.manage", { eventId: input.eventId })) throw forbidden();
  if (!(await repo.findUserById(input.userId))) throw notFound("Kullanıcı bulunamadı.");
  try {
    return await db().transaction(async (tx) => {
      const m = await repo.insertMembership({ ...input, role: role.data }, tx);
      if (m) await recordAudit({ actorUserId: actor.userId, action: "member.assign", resourceType: "event_membership", resourceId: m.id, eventId: input.eventId, metadata: { role: role.data, userId: input.userId } }, tx);
      return m ?? null; // null = zaten atanmıştı
    });
  } catch (e) {
    if (isForeignKeyViolation(e)) throw notFound("Etkinlik bulunamadı.");
    throw e;
  }
}

export async function removeMember(actor: Actor, membershipId: string) {
  const m = await repo.getMembership(membershipId);
  // Yetkisiz kullanıcı için "yok" ile "yetkim yok" ayırt edilemez (IDOR/BOLA).
  if (!m || !can(actor, "member.manage", { eventId: m.eventId })) throw notFound();
  await assertNotArchived(m.eventId);
  await db().transaction(async (tx) => {
    await repo.deleteMembership(m.id, tx);
    await recordAudit({ actorUserId: actor.userId, action: "member.remove", resourceType: "event_membership", resourceId: m.id, eventId: m.eventId, metadata: { role: m.role, userId: m.userId } }, tx);
  });
}

/** Başvuru yapma uygunluğu: aktif + e-postası doğrulanmış (aktivasyonla) + alan adı HÂLÂ izinli (yapılandırma değişmiş olabilir). */
export async function getStudentEligibility(userId: string) {
  const u = await repo.findUserById(userId);
  if (!u) return { eligible: false as const, reason: "no_user" as const };
  if (!u.isActive) return { eligible: false as const, reason: "inactive" as const };
  if (!u.emailVerifiedAt) return { eligible: false as const, reason: "email_unverified" as const };
  if (!isAllowedStudentEmail(u.email, env().ALLOWED_EMAIL_DOMAIN)) return { eligible: false as const, reason: "domain" as const };
  return { eligible: true as const, email: u.email, fullName: u.fullName };
}

/** E-posta şablonları için asgari alıcı bilgisi; pasif/olmayan kullanıcıya e-posta gönderilmez. */
export async function getUserForMail(userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const u = await repo.findUserById(userId);
  return u && u.isActive ? { id: u.id, email: u.email, fullName: u.fullName } : null;
}

// ---------------------------------------------------------------- yönetim listeleri (yetki serviste de denetlenir)
export async function listUsers(actor: Actor) {
  if (!can(actor, "user.manage")) throw forbidden();
  return repo.listUsers();
}

export async function listUsersWithRoles(actor: Actor, q?: string) {
  if (!can(actor, "user.manage")) throw forbidden();
  const [allUsers, memberships] = await Promise.all([
    repo.listUsers(),
    db()
      .select({
        userId: eventMemberships.userId,
        role: eventMemberships.role,
        eventName: events.name,
        eventYear: events.year,
      })
      .from(eventMemberships)
      .innerJoin(events, eq(eventMemberships.eventId, events.id)),
  ]);
  const rolesByUser = new Map<string, Array<{ role: Role; eventName: string; eventYear: number }>>();
  for (const m of memberships) {
    const arr = rolesByUser.get(m.userId) ?? [];
    arr.push({ role: m.role as Role, eventName: m.eventName, eventYear: m.eventYear });
    rolesByUser.set(m.userId, arr);
  }
  const needle = q?.trim().toLocaleLowerCase("tr-TR") ?? "";
  return allUsers
    .filter((u) => !needle || u.fullName.toLocaleLowerCase("tr-TR").includes(needle) || u.email.toLowerCase().includes(needle))
    .map((u) => ({ ...u, eventRoles: rolesByUser.get(u.id) ?? [] }));
}

/** `/uyeler` rol atama otomatik tamamlaması için aktif kullanıcı e-postaları (yalnızca `member.manage`). */
export async function listAssignableUsers(actor: Actor, eventId: string) {
  if (!can(actor, "member.manage", { eventId })) throw notFound();
  // Bütün hesapların ad/e-postası yalnızca hesap yöneticisine önerilir; organizatör adresi kendisi yazar (PDF 24).
  if (!can(actor, "user.manage")) return [];
  return db().select({ email: users.email, fullName: users.fullName }).from(users).where(eq(users.isActive, true)).limit(300);
}

export async function resendActivationByAdmin(actor: Actor, targetUserId: string) {
  if (!can(actor, "user.manage")) throw forbidden();
  const u = await repo.findUserById(targetUserId);
  if (!u || !u.isActive) throw notFound("Aktif kullanıcı bulunamadı.");
  await recordAudit({ actorUserId: actor.userId, action: "user.resend_activation", resourceType: "user", resourceId: u.id });
  return { id: u.id, email: u.email };
}

export async function createUserByAdmin(actor: Actor, input: { email: string; fullName: string }) {
  if (!can(actor, "user.manage")) throw forbidden();
  const name = profileSchema.shape.fullName.safeParse(input.fullName);
  if (!name.success) throw validationError(name.error.issues[0]!.message);
  return createUser({ email: input.email, fullName: name.data }, actor.userId);
}

export async function listEventMembers(actor: Actor, eventId: string) {
  if (!can(actor, "member.manage", { eventId })) throw notFound();
  return repo.listEventMembers(eventId);
}

export async function assignMemberByEmail(actor: Actor, input: { email: string; eventId: string; role: Role }) {
  if (!can(actor, "member.manage", { eventId: input.eventId })) throw forbidden();
  await assertNotArchived(input.eventId);
  const email = emailSchema.safeParse(input.email);
  if (!email.success) throw validationError("E-posta adresi geçersiz.");
  const user = await repo.findUserByEmail(email.data);
  if (!user) throw notFound("Bu e-posta ile kayıtlı kullanıcı yok. Önce yönetici hesabı açmalı.");
  return assignMember(actor, { userId: user.id, eventId: input.eventId, role: input.role });
}


/**
 * Bakım cron'u (Faz 9.1): süresi dolmuş/eski iptal edilmiş oturumları, tek kullanımlık jetonları
 * ve 24 saatten eski hız sınırı sayaçlarını güvenli şekilde temizler.
 */
export async function cleanupExpiredAuthRecords(clock: Clock = systemClock) {
  const now = clock.now();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [delSessions, delTokens, delLimits] = await Promise.all([
    db()
      .delete(sessions)
      .where(or(lt(sessions.expiresAt, now), lt(sessions.revokedAt, sevenDaysAgo)))
      .returning({ id: sessions.id }),
    db()
      .delete(oneTimeTokens)
      .where(or(lt(oneTimeTokens.expiresAt, now), lt(oneTimeTokens.usedAt, sevenDaysAgo)))
      .returning({ id: oneTimeTokens.id }),
    db()
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, oneDayAgo))
      .returning({ key: rateLimits.key }),
  ]);

  return {
    sessionsDeleted: delSessions.length,
    tokensDeleted: delTokens.length,
    rateLimitsDeleted: delLimits.length,
  };
}
