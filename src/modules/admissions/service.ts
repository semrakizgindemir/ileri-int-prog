import "server-only";
import { eq } from "drizzle-orm";
import { systemClock, type Clock } from "@/lib/clock";
import { formatDateTR } from "@/lib/datetime";
import { db, isUniqueViolation } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { applications } from "../applications/schema";
import { recordAudit } from "../audit/service";
import { assertNotArchived, getEventsByIds, getSetting } from "../events/service";
import { can, type Actor } from "../identity/authorization";
import { enqueueEmail } from "../notifications/service";
import { toClassBucket } from "../selection/algorithm";
import * as repo from "./repo";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

function assertManager(actor: Actor, eventId: string) {
  if (!can(actor, "application.review", { eventId })) throw notFound();
}

async function quotaFor(eventId: string, category: string) {
  return getSetting(eventId, category === "designer" ? "quota.designer" : "quota.programmer");
}

/**
 * Tekil kabul daveti oluşturur.
 * - Kabul 02: Kategori bazlı `pg_advisory_xact_lock` altında kontenjan denetlenir; eşzamanlı çağrılarda kota ASLA aşılmaz.
 * - Kabul 04: Davet e-postası aynı transaction'da `email_outbox`'a yazılır; SMTP hatasında kabul kaydı korunur ve tekrar denenir.
 */
export async function issueOffer(actor: Actor, eventId: string, applicationId: string, clock: Clock = systemClock) {
  assertManager(actor, eventId);
  await assertNotArchived(eventId);
  if (!isUuid(applicationId)) throw notFound();
  const event = (await getEventsByIds([eventId]))[0];
  if (!event) throw notFound();

  const found = await repo.findApplicationForOffer(eventId, applicationId);
  if (!found) throw notFound();
  if (found.app.status === "withdrawn") throw validationError("Geri çekilmiş başvuruya davet gönderilemez.");

  const [quota, confirmHours] = await Promise.all([quotaFor(eventId, found.app.category), getSetting(eventId, "admissions.confirm_hours")]);
  const now = clock.now();
  const expiresAt = new Date(now.getTime() + confirmHours * 3600_000);
  const deadlineText = formatDateTR(expiresAt, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  try {
    return await db().transaction(async (tx) => {
      await repo.lockCategory(eventId, found.app.category, tx);
      await repo.expirePendingForEvent(eventId, now, found.app.category, tx);
      const occupied = await repo.countOccupied(eventId, found.app.category, tx);
      if (occupied >= quota) throw conflict("Bu kategoride kontenjan dolu.");

      const offer = await repo.insertOffer(
        {
          eventId,
          applicationId: found.app.id,
          userId: found.app.userId,
          category: found.app.category,
          status: "pending",
          expiresAt,
          invitedBy: actor.userId,
          createdAt: now,
          updatedAt: now,
        },
        tx,
      );
      await tx.update(applications).set({ status: "accepted", updatedAt: now }).where(eq(applications.id, found.app.id));
      await enqueueEmail(
        {
          to: found.email,
          template: "admission_offer",
          payload: { userId: found.app.userId, eventName: event.name, eventSlug: event.slug, deadlineText },
        },
        clock,
        tx,
      );
      await recordAudit(
        { actorUserId: actor.userId, action: "admission.offer_issue", resourceType: "admission_offer", resourceId: offer.id, eventId, metadata: { category: found.app.category } },
        tx,
      );
      return offer;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Bu başvuru için zaten davet oluşturulmuş.");
    throw e;
  }
}

/** Seçim aşamasında "asil" (accepted) işaretlenmiş tüm davetsiz adaylara kontenjan dahilinde davet gönderir. */
export async function issueOffersForAccepted(actor: Actor, eventId: string, clock: Clock = systemClock) {
  assertManager(actor, eventId);
  const candidates = await repo.listUninvitedByStatus(eventId, "accepted");
  let issued = 0;
  let skipped = 0;
  for (const c of candidates) {
    try {
      await issueOffer(actor, eventId, c.applicationId, clock);
      issued++;
    } catch {
      skipped++;
    }
  }
  return { issued, skipped };
}

/**
 * Adayın kendi davetine yanıtı (onay / ret). Kimlik oturumdan gelir (IDOR yok).
 * Onayda kategori kilidi altında kontenjan tekrar doğrulanır ve kullanıcıya otomatik `participant` rolü verilir.
 */
export async function respondToOffer(actor: Actor, eventId: string, decision: "confirm" | "decline", clock: Clock = systemClock) {
  const now = clock.now();
  return db().transaction(async (tx) => {
    const offer = await repo.findOfferByUser(eventId, actor.userId, tx);
    if (!offer) throw notFound("Aktif bir katılım davetin bulunmuyor.");

    await repo.lockCategory(eventId, offer.category, tx);
    if (offer.status !== "pending") throw conflict("Bu davet zaten yanıtlanmış veya geçersiz.");
    if (offer.expiresAt <= now) {
      await repo.updateOfferStatus(offer.id, "expired", null, now, tx);
      await tx.update(applications).set({ status: "rejected", updatedAt: now }).where(eq(applications.id, offer.applicationId));
      throw validationError("Katılım onay süresi doldu.");
    }

    if (decision === "confirm") {
      const quota = await quotaFor(eventId, offer.category);
      const confirmed = await repo.countConfirmed(eventId, offer.category, tx);
      if (confirmed >= quota) throw conflict("Bu kategoride kontenjan doldu.");
      const updated = await repo.updateOfferStatus(offer.id, "confirmed", now, now, tx);
      await repo.grantParticipantRole(actor.userId, eventId, tx);
      await recordAudit({ actorUserId: actor.userId, action: "admission.confirm", resourceType: "admission_offer", resourceId: offer.id, eventId }, tx);
      return updated!;
    } else {
      const updated = await repo.updateOfferStatus(offer.id, "declined", now, now, tx);
      await tx.update(applications).set({ status: "withdrawn", updatedAt: now }).where(eq(applications.id, offer.applicationId));
      await recordAudit({ actorUserId: actor.userId, action: "admission.decline", resourceType: "admission_offer", resourceId: offer.id, eventId }, tx);
      return updated!;
    }
  });
}

/** Süresi dolan davetleri kapatır ve her kategorideki boş kontenjan kadar sıradaki yedek adayı davet eder (aynı sınıf öncelikli veya puan sırası). */
export async function expireAndPromoteWaitlist(actor: Actor, eventId: string, clock: Clock = systemClock) {
  assertManager(actor, eventId);
  const now = clock.now();
  const expiredRows = await repo.expirePendingForEvent(eventId, now);
  const [promoMode, gradeMap] = await Promise.all([
    getSetting(eventId, "admissions.promotion_mode"),
    repo.findGradesForOffers(expiredRows.map((o) => o.applicationId)),
  ]);
  let promoted = 0;

  for (const cat of ["programmer", "designer"] as const) {
    const quota = await quotaFor(eventId, cat);
    const occupied = await repo.countOccupied(eventId, cat);
    const slots = Math.max(0, quota - occupied);
    if (slots === 0) continue;
    const waitlisted = [...(await repo.listUninvitedByStatus(eventId, "waitlisted", cat))];
    const freedBuckets = expiredRows
      .filter((o) => o.category === cat)
      .map((o) => toClassBucket(gradeMap.get(o.applicationId) ?? 1));

    for (let i = 0; i < slots && waitlisted.length > 0; i++) {
      let pickIdx = 0;
      const preferredBucket = promoMode === "same_class_first" ? freedBuckets[i] : undefined;
      if (preferredBucket !== undefined) {
        const sameIdx = waitlisted.findIndex((w) => toClassBucket(w.grade) === preferredBucket);
        if (sameIdx >= 0) pickIdx = sameIdx;
      }
      const [chosen] = waitlisted.splice(pickIdx, 1);
      if (!chosen) break;
      try {
        await issueOffer(actor, eventId, chosen.applicationId, clock);
        promoted++;
      } catch {
        break;
      }
    }
  }
  return { expired: expiredRows.length, promoted };
}

/** Cron temizliği: tüm etkinliklerde süresi dolan davetleri kapatır. */
export const expireAllOverdueOffers = (clock: Clock = systemClock) => repo.expireAllPending(clock.now());

export async function getMyOffer(actor: Actor, eventId: string) {
  return repo.findOfferByUser(eventId, actor.userId);
}

export async function listMyOffers(actor: Actor) {
  const { admissionOffers } = await import("./schema");
  const { events } = await import("../events/schema");
  return db()
    .select({ offer: admissionOffers, eventName: events.name, eventSlug: events.slug })
    .from(admissionOffers)
    .innerJoin(events, eq(admissionOffers.eventId, events.id))
    .where(eq(admissionOffers.userId, actor.userId));
}

export async function getAdmissionOverview(actor: Actor, eventId: string) {
  assertManager(actor, eventId);
  const [offers, progQuota, desQuota, uninvitedAccepted, uninvitedWaitlist] = await Promise.all([
    repo.listOffersForEvent(eventId),
    getSetting(eventId, "quota.programmer"),
    getSetting(eventId, "quota.designer"),
    repo.listUninvitedByStatus(eventId, "accepted"),
    repo.listUninvitedByStatus(eventId, "waitlisted"),
  ]);
  const summary = {
    programmer: {
      quota: progQuota,
      confirmed: offers.filter((o) => o.offer.category === "programmer" && o.offer.status === "confirmed").length,
      pending: offers.filter((o) => o.offer.category === "programmer" && o.offer.status === "pending").length,
    },
    designer: {
      quota: desQuota,
      confirmed: offers.filter((o) => o.offer.category === "designer" && o.offer.status === "confirmed").length,
      pending: offers.filter((o) => o.offer.category === "designer" && o.offer.status === "pending").length,
    },
  };
  return { offers, summary, uninvitedAcceptedCount: uninvitedAccepted.length, uninvitedWaitlistCount: uninvitedWaitlist.length };
}
