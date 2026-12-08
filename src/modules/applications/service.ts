import "server-only";
import { db, isUniqueViolation, uniqueConstraint } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { conflict, forbidden, notFound, rateLimited, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { getApplicationWindow, getEventsByIds, getSetting } from "../events/service";
import { assertOwnedFile, deleteFile, storeUpload } from "../files/service";
import type { Actor } from "../identity/authorization";
import { getStudentEligibility } from "../identity/service";
import { hit } from "../identity/rate-limit";
import { enqueueEmail } from "../notifications/service";
import * as repo from "./repo";
import { applicationSchema } from "./validation";

const DENIED: Record<string, string> = {
  inactive: "Hesabın pasif.",
  email_unverified: "Başvuru için e-posta adresini etkinleştirme bağlantısıyla doğrulamış olmalısın.",
  domain: "Başvuru yalnızca BAÜN e-posta adresleriyle yapılabilir.",
  no_user: "Hesap bulunamadı.",
};

/** Başvuru yapabilir mi: yetkili hesap (doğrulanmış BAÜN e-postası) + açık başvuru penceresi. Her yazma işleminden önce çağrılır. */
async function assertCanApply(actor: Actor, eventId: string, clock: Clock) {
  const el = await getStudentEligibility(actor.userId);
  if (!el.eligible) throw forbidden(DENIED[el.reason]);
  const win = await getApplicationWindow(eventId, clock);
  if (!win.open) throw validationError(win.reason === "closed" ? "Başvuru süresi doldu." : win.reason === "not_started" ? "Başvurular henüz açılmadı." : "Bu etkinlik başvuruya açık değil.");
  return { email: el.email, win };
}

/** Başvuru formunun seçenek listeleri (fakülte → bölüm). */
export async function getFormOptions() {
  const [fac, dep] = await Promise.all([repo.listFaculties(), repo.listDepartments()]);
  return fac.map((f) => ({ id: f.id, name: f.name, departments: dep.filter((d) => d.facultyId === f.id).map((d) => ({ id: d.id, name: d.name })) }));
}

/** Yalnızca KENDİ başvurusu: kimlik oturumdan gelir, istemciden başvuru kimliği alınmaz (IDOR yok). */
export async function getMyApplication(actor: Actor, eventId: string) {
  return repo.findMine(eventId, actor.userId);
}

/**
 * Transkript yükleme (PDF 03: ≤ 10 MB). Boyut sınırı etkinlik ayarından (en çok 10 MB); içerik denetimi `files` modülünde.
 * Yükleme sayısı kötüye kullanıma karşı sınırlanır.
 */
export async function uploadTranscript(actor: Actor, eventId: string, data: Buffer, name: string, clock: Clock = systemClock) {
  await assertCanApply(actor, eventId, clock);
  if (!(await hit(`upload:${actor.userId}`, 20, 3600, clock)).allowed) throw rateLimited();
  const maxBytes = (await getSetting(eventId, "upload.transcript_max_mb")) * 1024 * 1024;
  const f = await storeUpload(actor, { purpose: "transcript", eventId, data, name, allowed: ["pdf", "png", "jpeg"], maxBytes });
  return { fileId: f.id, name: f.originalName, size: f.sizeBytes };
}

export async function getTranscriptLimitBytes(eventId: string) {
  return (await getSetting(eventId, "upload.transcript_max_mb")) * 1024 * 1024;
}

const UNIQUE_MESSAGES: Record<string, string> = {
  applications_event_user: "Bu etkinlik için zaten bir başvurun var.",
  applications_event_student_no_active: "Bu öğrenci numarasıyla bu etkinliğe zaten başvuru yapılmış.",
  applications_transcript_file_id_unique: "Bu transkript başka bir başvuruda kullanılıyor.",
};
const mapUnique = (e: unknown) => conflict(UNIQUE_MESSAGES[uniqueConstraint(e) ?? ""] ?? "Başvuru kaydedilemedi: mükerrer kayıt.");

async function parseAndCheck(actor: Actor, eventId: string, input: unknown) {
  const p = applicationSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const dep = await repo.findDepartment(p.data.departmentId);
  if (!dep || dep.facultyId !== p.data.facultyId) throw validationError("Seçilen bölüm, fakülteye ait değil."); // listeye bağlı: serbest metin yok
  return p.data;
}

/**
 * Başvuru oluştur (ilk gönderim). Çift tıklama/eşzamanlı gönderimde tek kayıt oluşur: UNIQUE(etkinlik, kullanıcı)
 * veritabanı kısıtı son sözü söyler. Onay e-postası aynı işlemde kuyruğa yazılır (outbox): kayıt varsa e-posta da vardır.
 */
export async function submitApplication(actor: Actor, eventId: string, input: unknown, clock: Clock = systemClock) {
  const { email } = await assertCanApply(actor, eventId, clock);
  const data = await parseAndCheck(actor, eventId, input);
  await assertOwnedFile(actor, data.transcriptFileId, { purpose: "transcript", eventId });
  const event = (await getEventsByIds([eventId]))[0];
  if (!event) throw notFound();
  try {
    return await db().transaction(async (tx) => {
      const row = await repo.insert({ ...data, eventId, userId: actor.userId }, tx);
      await recordAudit({ actorUserId: actor.userId, action: "application.submit", resourceType: "application", resourceId: row.id, eventId }, tx);
      await enqueueEmail({ to: email, template: "application_received", payload: { userId: actor.userId, eventName: event.name, eventSlug: event.slug } }, clock, tx);
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw mapUnique(e);
    throw e;
  }
}

/** Form tek uç: kayıt yoksa oluşturur, varsa süre içinde günceller. */
export async function saveApplication(actor: Actor, eventId: string, input: unknown, clock: Clock = systemClock) {
  if (await repo.findMine(eventId, actor.userId)) { await updateApplication(actor, eventId, input, clock); return { created: false }; }
  await submitApplication(actor, eventId, input, clock);
  return { created: true };
}

/** Başvuru süresi içinde güncelleme (PDF 03). Süre dolunca veya karar verilince yazma kapanır. */
export async function updateApplication(actor: Actor, eventId: string, input: unknown, clock: Clock = systemClock) {
  await assertCanApply(actor, eventId, clock);
  const mine = await repo.findMine(eventId, actor.userId);
  if (!mine) throw notFound("Başvuru bulunamadı.");
  if (mine.status !== "submitted") throw validationError("Başvurun işleme alındığı için artık güncellenemez.");
  const data = await parseAndCheck(actor, eventId, input);
  const fileChanged = data.transcriptFileId !== mine.transcriptFileId;
  if (fileChanged) await assertOwnedFile(actor, data.transcriptFileId, { purpose: "transcript", eventId });
  // Transkript veya öğrenci numarası değişirse önceki inceleme geçersiz: yeniden incelenir.
  const reverify = fileChanged || data.studentNo !== mine.studentNo;
  try {
    await db().transaction(async (tx) => {
      await repo.update(mine.id, data, reverify, tx);
      await recordAudit({ actorUserId: actor.userId, action: "application.update", resourceType: "application", resourceId: mine.id, eventId }, tx);
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw mapUnique(e);
    throw e;
  }
  if (fileChanged) await deleteFile(actor, mine.transcriptFileId).catch(() => undefined); // eski transkript depodan silinir
}
