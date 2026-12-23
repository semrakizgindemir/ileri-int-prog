import { PAGE_SIZE } from "@/lib/paginate";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { forbidden, notFound } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { can, type Actor } from "../identity/authorization";
import { emailOutbox } from "./schema";
import { render } from "./templates";
import { smtpTransport, type MailTransport } from "./transport";

const MAX_ATTEMPTS = 5;
const STUCK_AFTER_MIN = 10; // 'sending'de takılan (çöken) kayıtlar yeniden alınır

export async function enqueueEmail(v: { to: string; template: string; payload?: Record<string, unknown> }, clock: Clock = systemClock, x: Pick<ReturnType<typeof db>, "insert"> = db()) {
  await x.insert(emailOutbox).values({ toEmail: v.to, template: v.template, payload: v.payload ?? {}, nextAttemptAt: clock.now() });
}

type Claimed = { id: string; to_email: string; template: string; payload: Record<string, unknown>; attempts: number };

/**
 * Bekleyen e-postaları gönderir. Kayıtlar tek atomik UPDATE ile "sahiplenilir" (FOR UPDATE SKIP LOCKED):
 * iki işçi aynı e-postayı iki kez göndermez. Hata → üstel bekleme ile yeniden dene, 5 denemeden sonra 'failed'.
 */
export async function processOutbox(opts: { limit?: number; clock?: Clock; transport?: MailTransport } = {}) {
  const clock = opts.clock ?? systemClock;
  const transport = opts.transport ?? smtpTransport();
  const now = clock.now();
  const claimed = await db().execute(sql`
    UPDATE email_outbox SET status = 'sending', attempts = attempts + 1, claimed_at = ${now}
    WHERE id IN (
      SELECT id FROM email_outbox
      WHERE (status = 'pending' AND next_attempt_at <= ${now})
         OR (status = 'sending' AND claimed_at < ${new Date(now.getTime() - STUCK_AFTER_MIN * 60_000)})
      ORDER BY created_at LIMIT ${opts.limit ?? 20} FOR UPDATE SKIP LOCKED)
    RETURNING id, to_email, template, payload, attempts`);

  const result = { sent: 0, retried: 0, failed: 0 };
  for (const row of claimed.rows as Claimed[]) {
    try {
      const msg = await render(row.template, row.payload, clock);
      if (!msg) throw new PermanentError("alıcı veya şablon geçersiz");
      await transport.send({ to: row.to_email, ...msg });
      await db().execute(sql`UPDATE email_outbox SET status = 'sent', sent_at = ${clock.now()}, last_error = NULL WHERE id = ${row.id}`);
      result.sent++;
    } catch (e) {
      const permanent = e instanceof PermanentError || row.attempts >= MAX_ATTEMPTS;
      const next = new Date(clock.now().getTime() + 2 ** row.attempts * 60_000); // 2, 4, 8, 16 dk
      const error = (e instanceof Error ? e.message : String(e)).slice(0, 300); // sır/ham veri loglanmaz
      await db().execute(permanent
        ? sql`UPDATE email_outbox SET status = 'failed', last_error = ${error} WHERE id = ${row.id}`
        : sql`UPDATE email_outbox SET status = 'pending', last_error = ${error}, next_attempt_at = ${next} WHERE id = ${row.id}`);
      if (permanent) result.failed++;
      else result.retried++;
    }
  }
  return result;
}

class PermanentError extends Error {}

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** Sistem yöneticisi için e-posta kuyruğu görünümü ve özet sayıları (payload ham jeton/sır içermez). */
export async function listEmailOutbox(actor: Actor, filters: { status?: string; page?: number } = {}) {
  if (!can(actor, "user.manage")) throw forbidden();
  const validStatuses = new Set(["pending", "sending", "sent", "failed"]);
  const st = filters.status && validStatuses.has(filters.status) ? filters.status : undefined;

  const [counts, items] = await Promise.all([
    db().select({ status: emailOutbox.status, n: sql<string>`count(*)` }).from(emailOutbox).groupBy(emailOutbox.status),
    db()
      .select()
      .from(emailOutbox)
      .where(st ? eq(emailOutbox.status, st as "pending" | "sending" | "sent" | "failed") : undefined)
      .orderBy(desc(emailOutbox.createdAt))
      .limit(PAGE_SIZE + 1) // fazladan satır yalnızca "sonraki sayfa var mı" sorusunu yanıtlar
      .offset(((filters.page ?? 1) - 1) * PAGE_SIZE),
  ]);
  const map = new Map(counts.map((c) => [c.status, Number(c.n)]));
  return {
    summary: {
      pending: (map.get("pending") ?? 0) + (map.get("sending") ?? 0),
      sent: map.get("sent") ?? 0,
      failed: map.get("failed") ?? 0,
    },
    items: items.slice(0, PAGE_SIZE),
    hasNext: items.length > PAGE_SIZE,
  };
}

/** Hatalı/bekleyen bir e-posta kaydını sıfırlayıp tekrar kuyruğa alır (sistem yöneticisi). */
export async function retryEmailOutboxItem(actor: Actor, outboxId: string, clock: Clock = systemClock) {
  if (!can(actor, "user.manage")) throw forbidden();
  if (!isUuid(outboxId)) throw notFound();
  const [row] = await db()
    .update(emailOutbox)
    .set({ status: "pending", attempts: 0, lastError: null, nextAttemptAt: clock.now(), claimedAt: null })
    .where(eq(emailOutbox.id, outboxId))
    .returning();
  if (!row) throw notFound();
  await recordAudit({ actorUserId: actor.userId, action: "outbox.retry", resourceType: "email_outbox", resourceId: row.id });
  return row;
}

/** Sistem yöneticisi kuyruğu cron beklemeden hemen işler. */
export async function processOutboxByAdmin(actor: Actor) {
  if (!can(actor, "user.manage")) throw forbidden();
  const res = await processOutbox({ limit: 50 });
  await recordAudit({ actorUserId: actor.userId, action: "outbox.process_manual", resourceType: "email_outbox", metadata: res });
  return res;
}
