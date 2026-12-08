import { notFound } from "next/navigation";
import { getEventForManager } from "@/modules/events/service";
import { requireUser } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

/** Ayar sayfalarının ortak girişi: oturum → etkinlik → yönetim yetkisi. Yetkisiz ve var olmayan etkinlik aynı 404. */
export async function loadManaged(slug: string) {
  const { user, actor } = await requireUser();
  const event = await getEventForManager(actor, slug).catch(() => notFound());
  const unreadCount = await countUnreadNotifications(actor);
  return { user, actor, event, unreadCount };
}
