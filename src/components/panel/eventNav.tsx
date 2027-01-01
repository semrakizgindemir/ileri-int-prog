import { Award, ChartColumn, ClipboardList, CalendarDays, Compass, Gamepad2, LifeBuoy, Megaphone, Scale, Settings, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { can, type Actor } from "@/modules/identity/authorization";
import type { NavItem, NavPage } from "./AppShell";

/**
 * Etkinlik menüsü: YALNIZCA kullanıcının bu etkinlikteki yetkilerine uyan sayfalar. Asıl denetim her sayfada ayrıca
 * yapılır. Benzer işler tek satırda toplanır, sayfaları içerikte sekme olur.
 */
export function eventNav(actor: Actor, event: { id: string; slug: string }): NavItem[] {
  const base = `/panel/etkinlik/${event.slug}`, r = { eventId: event.id };
  const item = (label: string, icon: ReactNode, pages: Array<[ok: boolean, path: string, label: string]>): NavItem | null => {
    const open: NavPage[] = pages.filter(([ok]) => ok).map(([, path, l]) => ({ href: path ? `${base}/${path}` : base, label: l }));
    return open.length > 0 ? { label, icon, pages: open as NavItem["pages"] } : null;
  };
  const now = item("Şimdi", <Compass aria-hidden />, [[true, "", "Şimdi"]]);

  const list = can(actor, "event.manage", r)
    ? [
        now,
        item("Başvurular", <ClipboardList aria-hidden />, [[true, "basvurular", "Başvurular"], [true, "kabul", "Kabul ve davetler"]]),
        item("Program", <CalendarDays aria-hidden />, [[true, "egitim", "Oturumlar"], [true, "yoklama", "Yoklama"], [true, "yaratici", "Yaratıcı girdiler"], [true, "ucretler", "Eğitmen ücretleri"]]),
        item("Takımlar ve oyunlar", <Gamepad2 aria-hidden />, [[true, "takimlar", "Takımlar"], [true, "jam", "Jam süreci"], [true, "oyun", "Oyunlar"]]),
        item("Jüri", <Scale aria-hidden />, [[true, "juri", "Jüri ve sonuçlar"]]),
        item("Duyuru ve belgeler", <Megaphone aria-hidden />, [[true, "duyurular", "Duyurular"], [true, "medya", "Medya"], [true, "sertifikalar", "Sertifikalar"]]),
        item("Rapor ve bütçe", <ChartColumn aria-hidden />, [[true, "ozet", "Raporlar"], [true, "butce", "Bütçe ve sponsorlar"]]),
        item("Ayarlar", <Settings aria-hidden />, [[true, "ayarlar", "Etkinlik ayarları"], [true, "uyeler", "Üyeler ve roller"]]),
      ]
    : [
        now,
        can(actor, "jam.support", r)
          ? item("Destek", <LifeBuoy aria-hidden />, [[can(actor, "jam.access", r), "jam", "Destek talepleri"]])
          : item("Takım ve görevler", <UsersRound aria-hidden />, [[can(actor, "jam.access", r), "jam", "Jam alanı"], [can(actor, "team.access", r), "takimlar", "Takımım"]]),
        item("Oyunumuz", <Gamepad2 aria-hidden />, [[can(actor, "submission.access", r), "oyun", "Oyunumuz"]]),
        item("Değerlendirme", <Scale aria-hidden />, [[can(actor, "judging.score", r), "juri", "Değerlendirme"]]),
        item("Program", <CalendarDays aria-hidden />, [
          [can(actor, "training.access", r), "egitim", "Oturumlar"], [can(actor, "attendance.access", r), "yoklama", "Yoklama"],
          [can(actor, "creative.submit", r), "yaratici", "Yaratıcı girdilerim"], [can(actor, "payroll.view_own", r), "ucretler", "Hakedişlerim"],
        ]),
        item("Belgelerim", <Award aria-hidden />, [[can(actor, "certificate.access", r), "sertifikalar", "Sertifikalarım"], [can(actor, "media.access", r), "medya", "Medya galerisi"]]),
      ];
  return list.filter((i): i is NavItem => i !== null);
}
