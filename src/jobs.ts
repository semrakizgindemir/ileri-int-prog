import "server-only";
import { and, eq, gt, isNull, lte, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { formatDateTR } from "@/lib/datetime";
import { admissionOffers } from "@/modules/admissions/schema";
import { expireAllOverdueOffers } from "@/modules/admissions/service";
import { applications } from "@/modules/applications/schema";
import { cleanupOrphanTranscripts, purgeExpiredTranscripts } from "@/modules/applications/service";
import { events } from "@/modules/events/schema";
import { files } from "@/modules/files/schema";
import { cleanupExpiredAuthRecords } from "@/modules/identity/service";
import { jamDeadlines } from "@/modules/jam/schema";
import { juryAssignments, juryCriteriaSets, juryEvaluations } from "@/modules/judging/schema";
import { dispatchAllDueAnnouncements } from "@/modules/notifications/announcements";
import { sendDueReminders, type ReminderSource } from "@/modules/notifications/reminders";
import { processOutbox } from "@/modules/notifications/service";
import { games } from "@/modules/submissions/schema";
import { teamMembers } from "@/modules/teams/schema";
import { trainingInstructors, trainingSessions } from "@/modules/training/schema";
import { eventMemberships } from "@/modules/identity/schema";

/**
 * Zamana bağlı işler (PDF 05, 14, 21). Uygulamanın en üst katmanı: modülleri bir araya getirir.
 * Vercel'de cron uçları, kendi sunucusunda `src/instrumentation.ts` çağırır. Hepsi yinelenebilir (idempotent).
 */
const when = (d: Date) => formatDateTR(d, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

// ---------------------------------------------------------------- hatırlatma kaynakları (PDF 14)
/** Transkript yükleyip başvurusunu göndermeyenler. */
const application: ReminderSource = async ({ eventId, slug, name, now, until }) => {
  const [e] = await db().select({ d: events.applicationDeadline }).from(events).where(and(eq(events.id, eventId), gt(events.applicationDeadline, now), lte(events.applicationDeadline, until)));
  if (!e?.d) return [];
  const rows = await db().selectDistinct({ userId: files.ownerUserId }).from(files)
    .leftJoin(applications, and(eq(applications.eventId, files.eventId), eq(applications.userId, files.ownerUserId)))
    .where(and(eq(files.eventId, eventId), eq(files.purpose, "transcript"), isNull(files.deletedAt), isNull(applications.id)));
  return rows.map((r) => ({ userId: r.userId, eventId, sourceId: `application:${eventId}`, title: `Başvurunu tamamla — ${name}`, body: `${name} başvurun henüz gönderilmedi. Son başvuru: ${when(e.d!)}.`, link: `/etkinlik/${slug}/basvuru` }));
};

/** Süresi dolmak üzere olan, yanıtlanmamış katılım davetleri. */
const offer: ReminderSource = async ({ eventId, slug, name, now, until }) => {
  const rows = await db().select().from(admissionOffers)
    .where(and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.status, "pending"), gt(admissionOffers.expiresAt, now), lte(admissionOffers.expiresAt, until)));
  return rows.map((o) => ({ userId: o.userId, eventId, sourceId: `offer:${o.id}`, title: `Katılım onayı bekliyor — ${name}`, body: `Davetini ${when(o.expiresAt)} tarihine kadar onaylamazsan yerin yedek adaya geçer.`, link: `/etkinlik/${slug}/basvuru` }));
};

/** Yaklaşan eğitim oturumları: katılımcılar ve o oturumun eğitmenleri. */
const training: ReminderSource = async ({ eventId, slug, name, now, until }) => {
  const sessions = await db().select().from(trainingSessions).where(and(eq(trainingSessions.eventId, eventId), gt(trainingSessions.startsAt, now), lte(trainingSessions.startsAt, until)));
  if (!sessions.length) return [];
  const participants = await db().select({ userId: eventMemberships.userId }).from(eventMemberships).where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "participant")));
  const out = [];
  for (const s of sessions) {
    const teachers = await db().select({ userId: trainingInstructors.userId }).from(trainingInstructors).where(eq(trainingInstructors.sessionId, s.id));
    for (const userId of new Set([...participants, ...teachers].map((x) => x.userId))) {
      out.push({ userId, eventId, sourceId: `training:${s.id}:${s.startsAt.toISOString()}`, title: `Yaklaşan eğitim — ${s.title}`, body: `${name}: "${s.title}" ${when(s.startsAt)}${s.location ? `, ${s.location}` : ""}.`, link: `/panel/etkinlik/${slug}/egitim` });
    }
  }
  return out;
};

/** Teslim süresi dolmak üzereyken oyununu kesinleştirmemiş takımların üyeleri. */
const submission: ReminderSource = async ({ eventId, slug, name, now, until }) => {
  const [d] = await db().select().from(jamDeadlines).where(eq(jamDeadlines.eventId, eventId));
  const deadline = d?.extendedDeadline ?? d?.submissionDeadline;
  if (!deadline || deadline <= now || deadline > until) return [];
  const rows = await db().select({ userId: teamMembers.userId }).from(teamMembers)
    .leftJoin(games, eq(games.teamId, teamMembers.teamId))
    .where(and(eq(teamMembers.eventId, eventId), isNull(teamMembers.leftAt), or(isNull(games.id), isNull(games.finalVersionId))));
  return rows.map((r) => ({ userId: r.userId, eventId, sourceId: `submission:${eventId}:${deadline.toISOString()}`, title: `Oyun teslimi yaklaşıyor — ${name}`, body: `Takımının kesinleşmiş teslimi yok. Son teslim: ${when(deadline)}.`, link: `/panel/etkinlik/${slug}/oyun` }));
};

/** Sonuç açıklaması yaklaşırken onaylanmamış jüri değerlendirmeleri. */
const jury: ReminderSource = async ({ eventId, slug, name, now, until }) => {
  const [set] = await db().select().from(juryCriteriaSets).where(eq(juryCriteriaSets.eventId, eventId));
  if (!set?.announceAt || set.announceAt <= now || set.announceAt > until) return [];
  const rows = await db().selectDistinct({ userId: juryAssignments.jurorId }).from(juryAssignments)
    .leftJoin(juryEvaluations, and(eq(juryEvaluations.gameId, juryAssignments.gameId), eq(juryEvaluations.jurorId, juryAssignments.jurorId)))
    .where(and(eq(juryAssignments.eventId, eventId), or(isNull(juryEvaluations.status), ne(juryEvaluations.status, "approved"))));
  return rows.map((r) => ({ userId: r.userId, eventId, sourceId: `jury:${eventId}:${set.announceAt!.toISOString()}`, title: `Bekleyen değerlendirmen var — ${name}`, body: `Sonuçlar ${when(set.announceAt!)} tarihinde açıklanacak; atanan oyunları onaylamalısın.`, link: `/panel/etkinlik/${slug}/juri` }));
};

export const REMINDER_SOURCES = [application, offer, training, submission, jury];

/** Sık çalışan işler: duyurular, hatırlatmalar, e-posta kuyruğu. */
export async function runFrequentJobs(clock: Clock = systemClock) {
  const announcements = await dispatchAllDueAnnouncements(clock);
  const reminders = await sendDueReminders(REMINDER_SOURCES, clock);
  const outbox = await processOutbox({ clock });
  return { announcements, reminders, outbox };
}

/** Günde bir yeterli olan bakım işleri. */
export async function runCleanupJobs() {
  const [orphanTranscripts, expiredOffers, authCleanup, retentionTranscripts] = await Promise.all([
    cleanupOrphanTranscripts(), expireAllOverdueOffers(), cleanupExpiredAuthRecords(), purgeExpiredTranscripts(),
  ]);
  return { orphanTranscripts, expiredOffers, authCleanup, retentionTranscripts };
}

/** Birden çok sunucu örneğinde aynı anda yalnızca biri çalışsın (PostgreSQL danışma kilidi). */
export async function withSchedulerLock<T>(job: () => Promise<T>): Promise<T | null> {
  return db().transaction(async (tx) => {
    const res = await tx.execute(sql`select pg_try_advisory_xact_lock(hashtext('scheduler')) as ok`);
    return (res.rows[0] as { ok: boolean }).ok ? job() : null;
  });
}
