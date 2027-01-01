import "server-only";
import { and, asc, eq, isNull, lt, or } from "drizzle-orm";
import { db, isForeignKeyViolation, isUniqueViolation, uniqueConstraint } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { conflict, forbidden, notFound, rateLimited, validationError } from "@/lib/errors";
import { APPLICATION_TRANSITIONS } from "@/lib/state-machine";
import { applicationQuestions, applications, type ApplicationAnswer } from "./schema";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getApplicationWindow, getEventsByIds, getSetting } from "../events/service";
import { events } from "../events/schema";
import { files } from "../files/schema";
import { assertOwnedFile, deleteFile, listActiveFilesOlderThan, purgeSystemFile, storeUpload } from "../files/service";
import type { FileStorage } from "../files/storage";
import { can, type Actor } from "../identity/authorization";
import { addApplicantMembership, getStudentEligibility } from "../identity/service";
import { hit } from "../identity/rate-limit";
import { enqueueEmail } from "../notifications/service";
import * as repo from "./repo";
import { applicationSchema, departmentSchema, facultySchema, questionSchema } from "./validation";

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

/** Adayın tüm etkinliklerdeki kendi başvuruları (Aday Portalı için). */
export async function listMyApplications(actor: Actor) {
  const { events } = await import("../events/schema");
  return db()
    .select({
      application: applications,
      eventName: events.name,
      eventSlug: events.slug,
      eventYear: events.year,
    })
    .from(applications)
    .innerJoin(events, eq(applications.eventId, events.id))
    .where(eq(applications.userId, actor.userId));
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

export type RequiredApplicationFields = {
  githubUsername: boolean;
  portfolioUrl: boolean;
  experience: boolean;
  technologies: boolean;
  motivation: boolean;
};

const REQUIRED_FIELD_LABELS: Record<keyof RequiredApplicationFields, string> = {
  githubUsername: "GitHub kullanıcı adı",
  portfolioUrl: "Portfolyo adresi",
  experience: "Önceki oyun geliştirme deneyimi",
  technologies: "Teknoloji ve araçlar",
  motivation: "Katılım motivasyonu",
};

/** Etkinlik ayarlarından hangi isteğe bağlı alanların zorunlu olduğunu okur (PDF 03 + 20). */
export async function getRequiredFields(eventId: string): Promise<RequiredApplicationFields> {
  const [github, portfolio, experience, technologies, motivation] = await Promise.all([
    getSetting(eventId, "application.require_github"),
    getSetting(eventId, "application.require_portfolio"),
    getSetting(eventId, "application.require_experience"),
    getSetting(eventId, "application.require_technologies"),
    getSetting(eventId, "application.require_motivation"),
  ]);
  return {
    githubUsername: github === 1,
    portfolioUrl: portfolio === 1,
    experience: experience === 1,
    technologies: technologies === 1,
    motivation: motivation === 1,
  };
}

/** Eksik ve hatalı alanların HEPSİNİ birden döndürür: aday formu tek tek deneyerek doldurmasın. */
async function parseAndCheck(_actor: Actor, eventId: string, input: unknown) {
  const raw = (input ?? {}) as Record<string, unknown> & { answers?: Record<string, unknown> };
  const empty = (v: unknown) => typeof v !== "string" || !v.trim();
  const p = applicationSchema.safeParse(input);
  const [req, questions] = await Promise.all([getRequiredFields(eventId), listQuestions(eventId)]);

  const errors: Record<string, string> = {};
  for (const i of p.error?.issues ?? []) errors[i.path[0] === "answers" ? `q_${String(i.path[1])}` : String(i.path[0] ?? "form")] ??= i.message;
  for (const k of Object.keys(REQUIRED_FIELD_LABELS) as Array<keyof RequiredApplicationFields>) {
    if (req[k] && empty(raw[k])) errors[k] ??= `${REQUIRED_FIELD_LABELS[k]} bu etkinlik için zorunlu.`;
  }
  if (!errors.facultyId && !errors.departmentId) {
    const dep = await repo.findDepartment(String(raw.departmentId));
    if (!dep || dep.facultyId !== raw.facultyId) errors.departmentId = "Seçilen bölüm, fakülteye ait değil."; // listeye bağlı: serbest metin yok
  }
  for (const q of questions) if (q.required && empty(raw.answers?.[q.id])) errors[`q_${q.id}`] ??= `"${q.label}" sorusu zorunlu.`;

  const first = Object.values(errors)[0];
  if (!p.success || first) throw validationError(first ?? "Form geçersiz.", errors);
  const answers: ApplicationAnswer[] = questions.flatMap((q) => (p.data.answers[q.id] ? [{ id: q.id, label: q.label, value: p.data.answers[q.id]! }] : []));
  return { ...p.data, answers };
}

// ---------------------------------------------------------------- etkinliğe özel sorular
export const listQuestions = (eventId: string) =>
  db().select().from(applicationQuestions).where(eq(applicationQuestions.eventId, eventId)).orderBy(asc(applicationQuestions.createdAt));

export async function addQuestion(actor: Actor, eventId: string, input: unknown) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = questionSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  if ((await listQuestions(eventId)).length >= 15) throw validationError("Bir etkinliğe en fazla 15 ek soru eklenebilir.");
  try {
    return await db().transaction(async (tx) => {
      const [row] = await tx.insert(applicationQuestions).values({ eventId, ...p.data }).returning();
      await recordAudit({ actorUserId: actor.userId, action: "question.create", resourceType: "application_question", resourceId: row!.id, eventId }, tx);
      return row!;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu soru zaten var.");
    throw e;
  }
}

export async function removeQuestion(actor: Actor, eventId: string, questionId: string) {
  if (!can(actor, "event.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  if (!/^[0-9a-f-]{36}$/i.test(questionId)) throw notFound();
  await db().transaction(async (tx) => {
    const [row] = await tx.delete(applicationQuestions).where(and(eq(applicationQuestions.id, questionId), eq(applicationQuestions.eventId, eventId))).returning();
    if (!row) throw notFound();
    await recordAudit({ actorUserId: actor.userId, action: "question.delete", resourceType: "application_question", resourceId: row.id, eventId }, tx);
  });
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
      await addApplicantMembership(actor.userId, eventId, tx);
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

/** Başvuruyu geri çekme (PDF 03, 01-dilim-3.2b §E). Durum makinesiyle korunur. */
export async function withdrawApplication(actor: Actor, eventId: string, clock: Clock = systemClock) {
  await assertNotArchived(eventId);
  return db().transaction(async (tx) => {
    const mine = await repo.findMine(eventId, actor.userId, tx);
    if (!mine) throw notFound("Başvuru bulunamadı.");
    APPLICATION_TRANSITIONS.assertTransition(
      mine.status as keyof typeof APPLICATION_TRANSITIONS.table,
      "withdrawn",
      "Bu başvuru artık geri çekilemez.",
    );
    const [row] = await tx.update(applications).set({ status: "withdrawn", updatedAt: clock.now() }).where(eq(applications.id, mine.id)).returning();
    await recordAudit({ actorUserId: actor.userId, action: "application.withdraw", resourceType: "application", resourceId: mine.id, eventId }, tx);
    return row!;
  });
}

// ---------------------------------------------------------------- fakülte / bölüm kataloğu (sistem yöneticisi)
export async function createFaculty(actor: Actor, input: unknown) {
  if (!can(actor, "catalog.manage")) throw forbidden();
  const p = facultySchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  try {
    return await db().transaction(async (tx) => {
      const row = await repo.insertFaculty(p.data, tx);
      await recordAudit({ actorUserId: actor.userId, action: "catalog.faculty_create", resourceType: "faculty", resourceId: row.id, metadata: { name: row.name } }, tx);
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu isimde bir fakülte zaten var.");
    throw e;
  }
}

export async function deleteFaculty(actor: Actor, facultyId: string) {
  if (!can(actor, "catalog.manage")) throw forbidden();
  if (!/^[0-9a-f-]{36}$/i.test(facultyId)) throw notFound();
  try {
    const row = await db().transaction(async (tx) => {
      const r = await repo.deleteFaculty(facultyId, tx);
      if (r) await recordAudit({ actorUserId: actor.userId, action: "catalog.faculty_delete", resourceType: "faculty", resourceId: r.id, metadata: { name: r.name } }, tx);
      return r;
    });
    if (!row) throw notFound();
    return row;
  } catch (e) {
    if (isForeignKeyViolation(e)) throw conflict("Bu fakülteye bağlı bölüm veya başvuru olduğu için silinemez.");
    throw e;
  }
}

export async function createDepartment(actor: Actor, input: unknown) {
  if (!can(actor, "catalog.manage")) throw forbidden();
  const p = departmentSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  if (!(await repo.findFaculty(p.data.facultyId))) throw notFound("Fakülte bulunamadı.");
  try {
    return await db().transaction(async (tx) => {
      const row = await repo.insertDepartment(p.data, tx);
      await recordAudit({ actorUserId: actor.userId, action: "catalog.department_create", resourceType: "department", resourceId: row.id, metadata: { name: row.name } }, tx);
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu fakültede aynı isimde bir bölüm zaten var.");
    throw e;
  }
}

export async function deleteDepartment(actor: Actor, departmentId: string) {
  if (!can(actor, "catalog.manage")) throw forbidden();
  if (!/^[0-9a-f-]{36}$/i.test(departmentId)) throw notFound();
  try {
    const row = await db().transaction(async (tx) => {
      const r = await repo.deleteDepartment(departmentId, tx);
      if (r) await recordAudit({ actorUserId: actor.userId, action: "catalog.department_delete", resourceType: "department", resourceId: r.id, metadata: { name: r.name } }, tx);
      return r;
    });
    if (!row) throw notFound();
    return row;
  } catch (e) {
    if (isForeignKeyViolation(e)) throw conflict("Bu bölüme bağlı başvuru olduğu için silinemez.");
    throw e;
  }
}

// ---------------------------------------------------------------- yetim transkript temizliği (cron)
/** Hiçbir başvuruya bağlanmamış ve bekleme süresini aşmış transkript yüklemelerini temizler. */
export async function cleanupOrphanTranscripts(opts: { olderThanMs?: number; clock?: Clock; storage?: FileStorage } = {}) {
  const olderThanMs = opts.olderThanMs ?? 24 * 60 * 60 * 1000;
  const clock = opts.clock ?? systemClock;
  const cutoff = new Date(clock.now().getTime() - olderThanMs);
  const candidates = await listActiveFilesOlderThan("transcript", cutoff);
  if (candidates.length === 0) return { checked: 0, deleted: 0 };
  const referenced = await repo.referencedTranscriptIds(candidates.map((f) => f.id));
  let deleted = 0;
  for (const f of candidates) {
    if (referenced.has(f.id)) continue;
    if (await purgeSystemFile(f.id, "orphan_transcript", opts.storage)) deleted++;
  }
  return { checked: candidates.length, deleted };
}

/**
 * Veri saklama politikası temizliği (PDF 24, Faz 9.3):
 * Arşivlenmiş veya bitiş tarihi üzerinden `application.retention_days` (varsayılan 90) gün geçmiş etkinliklerdeki
 * transkript dosyalarını depodan kalıcı olarak siler ve `files.deleted_at` ile işaretler (denetim izi korunur).
 */
export async function purgeExpiredTranscripts(opts: { clock?: Clock; storage?: FileStorage } = {}) {
  const clock = opts.clock ?? systemClock;
  const now = clock.now();
  const candidateEvents = await db()
    .select({ id: events.id, status: events.status, archivedAt: events.archivedAt, endsAt: events.endsAt })
    .from(events)
    .where(or(eq(events.status, "archived"), lt(events.endsAt, now)));

  let purgedFiles = 0;
  for (const ev of candidateEvents) {
    const refDate = ev.archivedAt ?? ev.endsAt;
    if (!refDate) continue;
    const retentionDays = await getSetting(ev.id, "application.retention_days");
    if (now.getTime() - refDate.getTime() < retentionDays * 24 * 60 * 60 * 1000) continue;

    const transcriptFiles = await db()
      .select({ fileId: files.id })
      .from(applications)
      .innerJoin(files, eq(applications.transcriptFileId, files.id))
      .where(and(eq(applications.eventId, ev.id), eq(files.purpose, "transcript"), isNull(files.deletedAt)));

    for (const tf of transcriptFiles) {
      if (await purgeSystemFile(tf.fileId, "retention_policy", opts.storage)) purgedFiles++;
    }
  }
  return { checkedEvents: candidateEvents.length, purgedFiles };
}

/** Yeni etkinliğe önceki etkinliğin ek başvuru soruları kopyalanır (PDF 02). */
export async function copyQuestions(actor: Actor, fromEventId: string, toEventId: string) {
  if (!can(actor, "event.manage", { eventId: fromEventId })) throw notFound();
  for (const q of await listQuestions(fromEventId)) await addQuestion(actor, toEventId, { label: q.label, required: q.required });
}
