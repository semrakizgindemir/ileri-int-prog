import { Bell, Building2, CalendarRange, CircleUser, House, LibraryBig, Mail, ScrollText, Users } from "lucide-react";
import type { ReactNode } from "react";
import AppShell, { type NavGroup } from "@/components/panel/AppShell";
import { workspaceTitleFor } from "@/components/panel/labels";
import { requireUser } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

/** Etkinlik dışı panel sayfalarının iskeleti. Yetki burada değil, her sayfada denetlenir. */
export default async function HomeLayout({ children }: { children: ReactNode }) {
  const { user, actor } = await requireUser();
  const unreadCount = await countUnreadNotifications(actor);
  const groups: NavGroup[] = [
    { items: [
      { top: true, href: "/panel", label: "Panelim", icon: <House aria-hidden /> },
      { href: "/panel/bildirimler", label: "Bildirimler", icon: <Bell aria-hidden />, count: unreadCount },
      { href: "/panel/hesap", label: "Hesabım", icon: <CircleUser aria-hidden /> },
    ] },
  ];
  if (actor.isSystemAdmin) {
    groups.push({ heading: "Sistem yönetimi", items: [
      { top: true, href: "/panel/yonetim/etkinlikler", label: "Etkinlikler", icon: <CalendarRange aria-hidden /> },
      { href: "/panel/yonetim/kullanicilar", label: "Kullanıcılar", icon: <Users aria-hidden /> },
      { href: "/panel/yonetim/fakulteler", label: "Fakülte ve bölümler", icon: <Building2 aria-hidden /> },
      { href: "/panel/yonetim/eposta", label: "E-posta kuyruğu", icon: <Mail aria-hidden /> },
      { href: "/panel/yonetim/denetim", label: "Denetim günlüğü", icon: <ScrollText aria-hidden /> },
    ] });
  }
  groups.push({ heading: "Site", items: [{ top: true, href: "/arsiv", label: "Etkinlik arşivi", icon: <LibraryBig aria-hidden /> }] });

  return (
    <AppShell navLabel="Panel menüsü" groups={groups} crumbs={[{ href: "/panel", label: "Panel" }]} userName={user.fullName} roleLabel={workspaceTitleFor(actor)} unreadCount={unreadCount}>
      {children}
    </AppShell>
  );
}
