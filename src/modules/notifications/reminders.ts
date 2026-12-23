import "server-only";
import { db } from "@/lib/db";
import { systemClock, type Clock } from "@/lib/clock";
import { listPublishedEvents, getSettingsSnapshot } from "../events/service";
import { inAppNotifications } from "./schema";
import { enqueueEmail } from "./service";
import { getUserForMail } from "../identity/service";

export type Reminder = { userId: string; eventId: string; sourceId: string; title: string; body: string; link: string };

/**
 * Tek bir hatırlatma: panel bildirimi + e-posta. UNIQUE(kullanıcı, tür, kaynak) sayesinde zamanlayıcı kaç kez
 * çalışırsa çalışsın kişi bir kez uyarılır; e-posta yalnızca bildirim yeni eklendiyse kuyruğa girer.
 */
export async function deliverReminder(r: Reminder, clock: Clock = systemClock, kind: "reminder" | "system" = "reminder") {
  return db().transaction(async (tx) => {
    const inserted = await tx.insert(inAppNotifications).values({ ...r, kind }).onConflictDoNothing().returning({ id: inAppNotifications.id });
    if (!inserted.length) return false;
    const user = await getUserForMail(r.userId);
    if (user) await enqueueEmail({ to: user.email, template: "reminder", payload: { userId: r.userId, title: r.title, body: r.body, link: r.link } }, clock, tx);
    return true;
  });
}

export type ReminderSource = (ctx: { eventId: string; slug: string; name: string; now: Date; until: Date }) => Promise<Reminder[]>;

/** Yayındaki her etkinlik için, ayarlanan süre içinde kalan işleri hatırlatır. Kaynaklar (başvuru, davet…) dışarıdan verilir. */
export async function sendDueReminders(sources: ReminderSource[], clock: Clock = systemClock) {
  let sent = 0;
  for (const e of await listPublishedEvents()) {
    const read = await getSettingsSnapshot(e.id);
    if (read("reminder.enabled") !== 1) continue;
    const now = clock.now();
    const until = new Date(now.getTime() + read("reminder.hours_before") * 3_600_000);
    for (const source of sources) {
      for (const r of await source({ eventId: e.id, slug: e.slug, name: e.name, now, until })) {
        if (await deliverReminder(r, clock)) sent++;
      }
    }
  }
  return { sent };
}
