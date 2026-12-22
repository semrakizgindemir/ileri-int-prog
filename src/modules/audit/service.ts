import { and, desc, eq, ilike } from "drizzle-orm";
import { db } from "@/lib/db";
import { forbidden, notFound } from "@/lib/errors";
import { events } from "../events/schema";
import { can, type Actor } from "../identity/authorization";
import { users } from "../identity/schema";
import { auditLog } from "./schema";

type Executor = Pick<ReturnType<typeof db>, "insert">;

export type AuditEntry = {
  actorUserId: string | null;
  action: string;          // örn. "auth.login", "member.assign", "user.deactivate"
  resourceType: string;
  resourceId?: string;
  eventId?: string;
  metadata?: Record<string, unknown>; // parola/jeton/öğrenci no/transkript YAZILMAZ
};

/** Kritik işlemleri kaydeder. Bir transaction içindeyse aynı executor verilir: işlem geri alınırsa kayıt da gider. */
export async function recordAudit(entry: AuditEntry, x: Executor = db()): Promise<void> {
  await x.insert(auditLog).values({
    actorUserId: entry.actorUserId, action: entry.action, resourceType: entry.resourceType,
    resourceId: entry.resourceId, eventId: entry.eventId, metadata: entry.metadata ?? {},
  });
}

/**
 * Denetim günlüğü görüntüleyici (yalnızca sistem yöneticisi veya ilgili etkinliğin `report.read` yetkilisi).
 * Değişmez tablodan okur; parola/jeton/transkript içermez.
 */
export async function listAuditLogs(
  actor: Actor,
  filters: { eventId?: string; action?: string; limit?: number; offset?: number } = {},
) {
  if (filters.eventId) {
    if (!can(actor, "report.read", { eventId: filters.eventId })) throw notFound();
  } else {
    if (!can(actor, "user.manage")) throw forbidden();
  }

  const conds = [];
  if (filters.eventId) conds.push(eq(auditLog.eventId, filters.eventId));
  if (filters.action?.trim()) conds.push(ilike(auditLog.action, `%${filters.action.trim()}%`));

  const rows = await db()
    .select({
      log: auditLog,
      actorName: users.fullName,
      actorEmail: users.email,
      eventName: events.name,
      eventSlug: events.slug,
    })
    .from(auditLog)
    .leftJoin(users, eq(auditLog.actorUserId, users.id))
    .leftJoin(events, eq(auditLog.eventId, events.id))
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(desc(auditLog.at), desc(auditLog.id))
    .limit(Math.min(Math.max(filters.limit ?? 100, 1), 200))
    .offset(Math.max(filters.offset ?? 0, 0));

  return rows;
}
