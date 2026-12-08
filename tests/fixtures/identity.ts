import { db } from "@/lib/db";
import { events } from "@/modules/events/schema";
import { createUser, issueToken, completeWithToken, loadActor } from "@/modules/identity/service";
import { assignMember } from "@/modules/identity/service";
import type { Role } from "@/modules/identity/authorization";

export const PASSWORD = "Sentetik-Parola-123";

export class FakeClock {
  constructor(private t = new Date("2027-01-10T10:00:00Z")) {}
  now() { return new Date(this.t); }
  advance(ms: number) { this.t = new Date(this.t.getTime() + ms); }
}

/** Sentetik, aktif ve parolası belirlenmiş kullanıcı (gerçek öğrenci verisi değil). */
export async function makeUser(email: string, opts: { admin?: boolean; fullName?: string } = {}) {
  const user = await createUser({ email, fullName: opts.fullName ?? "Test Kullanıcı", isSystemAdmin: opts.admin });
  const token = await issueToken(user.id, "activation");
  await completeWithToken("activation", token, PASSWORD);
  return user;
}

export async function makeEvent(slug: string) {
  const [e] = await db().insert(events).values({ slug, name: slug, year: 2027 }).returning();
  return e!;
}

export async function actorOf(userId: string) {
  return (await loadActor(userId))!.actor;
}

/** Sistem yöneticisi aracılığıyla üyelik atar. */
export async function grant(adminId: string, userId: string, eventId: string, role: Role) {
  return assignMember(await actorOf(adminId), { userId, eventId, role });
}
