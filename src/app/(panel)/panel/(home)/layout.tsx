import { Bell, Building2, CalendarRange, CircleUser, House, Mail, ScrollText, Users } from "lucide-react";
import type { ReactNode } from "react";
import AppShell, { type NavItem } from "@/components/panel/AppShell";
import { workspaceTitleFor } from "@/components/panel/labels";
import { env } from "@/lib/env";
import { requireUser } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

/** Etkinlik dışı panel sayfalarının iskeleti. Yetki burada değil, her sayfada denetlenir. */
export default async function HomeLayout({ children }: { children: ReactNode }) {
  const { user, actor } = await requireUser();
  const unreadCount = await countUnreadNotifications(actor);
  const one = (href: string, label: string, icon: ReactNode, count?: number): NavItem => ({ label, icon, count, pages: [{ href, label }] });
  const items = [
    one("/panel", "Etkinliklerim", <House aria-hidden />),
    ...(actor.isSystemAdmin ? [
      one("/panel/yonetim/etkinlikler", "Etkinlikleri yönet", <CalendarRange aria-hidden />),
      one("/panel/yonetim/kullanicilar", "Kullanıcılar", <Users aria-hidden />),
      one("/panel/yonetim/fakulteler", "Fakülte ve bölümler", <Building2 aria-hidden />),
      one("/panel/yonetim/eposta", "E-posta kuyruğu", <Mail aria-hidden />),
      one("/panel/yonetim/denetim", "Denetim günlüğü", <ScrollText aria-hidden />),
    ] : []),
    one("/panel/bildirimler", "Bildirimler", <Bell aria-hidden />, unreadCount),
    one("/panel/hesap", "Hesabım", <CircleUser aria-hidden />),
  ];

  return (
    <AppShell navLabel="Panel menüsü" items={items} userName={user.fullName} roleLabel={workspaceTitleFor(actor)} unreadCount={unreadCount} demo={env().DEMO_LOGIN}>
      {children}
    </AppShell>
  );
}
