import { notFound } from "next/navigation";
import { getEventForManager } from "@/modules/events/service";
import { requireUser } from "@/modules/identity/context";

/** Ayar sayfalarının ortak girişi: oturum → etkinlik → yönetim yetkisi. Yetkisiz ve var olmayan etkinlik aynı 404. */
export async function loadManaged(slug: string) {
  const { actor } = await requireUser();
  const event = await getEventForManager(actor, slug).catch(() => notFound());
  return { actor, event };
}
