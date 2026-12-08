import { db } from "@/lib/db";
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
