import "server-only";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { localDate } from "@/lib/zod-date";
import { systemClock, type Clock } from "@/lib/clock";
import { db } from "@/lib/db";
import { notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { assertNotArchived } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { eventMemberships, users } from "../identity/schema";
import { announcements, inAppNotifications } from "./schema";
import { enqueueEmail } from "./service";

const VALID_ROLES = new Set(["organizer", "instructor", "assistant_instructor", "jury", "participant", "applicant"]);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const announcementSchema = z.object({
  title: z.string().trim().min(2, "Başlık en az 2 karakter olmalı.").max(120),
  body: z.string().trim().min(2, "İçerik en az 2 karakter olmalı.").max(4000),
  audienceRoles: z.array(z.string()).default([]).refine((rs) => rs.every((r) => VALID_ROLES.has(r)), "Geçersiz hedef rol."),
  publishAt: localDate.optional(),
  sendEmail: z.boolean().optional().default(false),
}).strict();

export async function createAnnouncement(actor: Actor, eventId: string, input: unknown, clock: Clock = systemClock) {
  if (!can(actor, "announcement.manage", { eventId })) throw notFound();
  await assertNotArchived(eventId);
  const p = announcementSchema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const publishAt = p.data.publishAt ?? clock.now();

  const ann = await db().transaction(async (tx) => {
    const [row] = await tx
      .insert(announcements)
      .values({
        eventId,
        title: p.data.title,
        body: p.data.body,
        audienceRoles: p.data.audienceRoles,
        publishAt,
        status: "scheduled",
        sendEmail: p.data.sendEmail,
        createdBy: actor.userId,
      })
      .returning();
    await recordAudit({ actorUserId: actor.userId, action: "announcement.create", resourceType: "announcement", resourceId: row!.id, eventId }, tx);
    return row!;
  });

  if (publishAt <= clock.now()) {
    await dispatchDueAnnouncements(eventId, { clock });
  }
  return ann;
}

/** Bütün etkinliklerde zamanı gelen duyurular (zamanlayıcı/cron). */
export async function dispatchAllDueAnnouncements(clock: Clock = systemClock) {
  const due = await db()
    .selectDistinct({ eventId: announcements.eventId })
    .from(announcements)
    .where(and(eq(announcements.status, "scheduled"), lte(announcements.publishAt, clock.now())));
  let dispatched = 0;
  for (const d of due) dispatched += (await dispatchDueAnnouncements(d.eventId, { clock })).dispatched;
  return { dispatched };
}

/** Zamanı gelmiş duyuruları hedef kitleye tekil (ON CONFLICT DO NOTHING) olarak dağıtır. */
export async function dispatchDueAnnouncements(eventId: string, opts: { clock?: Clock } = {}) {
  const clock = opts.clock ?? systemClock;
  const now = clock.now();
  const due = await db()
    .select()
    .from(announcements)
    .where(and(eq(announcements.eventId, eventId), eq(announcements.status, "scheduled"), lte(announcements.publishAt, now)));

  let delivered = 0;
  for (const ann of due) {
    const members = await db()
      .select({ userId: users.id, email: users.email })
      .from(eventMemberships)
      .innerJoin(users, eq(eventMemberships.userId, users.id))
      .where(
        ann.audienceRoles.length > 0
          ? and(eq(eventMemberships.eventId, eventId), inArray(eventMemberships.role, ann.audienceRoles as never[]))
          : eq(eventMemberships.eventId, eventId),
      );
    const uniqueUsers = new Map(members.map((m) => [m.userId, m.email]));

    await db().transaction(async (tx) => {
      for (const [userId, email] of uniqueUsers.entries()) {
        const res = await tx
          .insert(inAppNotifications)
          .values({
            userId,
            eventId,
            kind: "announcement",
            sourceId: ann.id,
            title: ann.title,
            body: ann.body,
          })
          .onConflictDoNothing()
          .returning();
        if (res.length > 0) {
          delivered++;
          if (ann.sendEmail) {
            await enqueueEmail({ to: email, template: "announcement", payload: { title: ann.title, body: ann.body } }, clock, tx);
          }
        }
      }
      await tx.update(announcements).set({ status: "sent", sentAt: now }).where(eq(announcements.id, ann.id));
    });
  }
  return { dispatched: due.length, delivered };
}

export async function listMyNotifications(actor: Actor) {
  return db().select().from(inAppNotifications).where(eq(inAppNotifications.userId, actor.userId)).orderBy(desc(inAppNotifications.createdAt)).limit(300);
}

export async function countUnreadNotifications(actor: Actor): Promise<number> {
  const rows = await db()
    .select({ n: sql<string>`count(*)` })
    .from(inAppNotifications)
    .where(and(eq(inAppNotifications.userId, actor.userId), sql`${inAppNotifications.readAt} is null`));
  return Number(rows[0]?.n ?? 0);
}

export async function listEventAnnouncements(actor: Actor, eventId: string) {
  if (!can(actor, "announcement.manage", { eventId })) throw notFound();
  return db().select().from(announcements).where(eq(announcements.eventId, eventId)).orderBy(desc(announcements.createdAt));
}

export async function markNotificationRead(actor: Actor, notificationId: string) {
  if (!isUuid(notificationId)) throw notFound();
  const [row] = await db()
    .update(inAppNotifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(inAppNotifications.id, notificationId), eq(inAppNotifications.userId, actor.userId)))
    .returning();
  if (!row) throw notFound();
  return row;
}
