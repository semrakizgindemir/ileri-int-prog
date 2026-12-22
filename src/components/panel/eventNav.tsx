import {
  Award, Banknote, CalendarDays, ChartColumn, ClipboardList, Gamepad2, GraduationCap, Images, LayoutDashboard, LifeBuoy, Megaphone,
  Palette, QrCode, Scale, Settings, Timer, UserCheck, Users, UsersRound, Wallet,
} from "lucide-react";
import { can, type Actor } from "@/modules/identity/authorization";
import type { NavGroup, NavItem } from "./AppShell";

/** Etkinlik menüsü: YALNIZCA kullanıcının bu etkinlikteki yetkilerine uyan modüller. Asıl denetim her sayfada ayrıca yapılır. */
export function eventNav(actor: Actor, event: { id: string; slug: string }): NavGroup[] {
  const base = `/panel/etkinlik/${event.slug}`;
  const r = { eventId: event.id };

  if (can(actor, "event.manage", r)) {
    return [
      { items: [
        { href: base, label: "Genel bakış", icon: <LayoutDashboard aria-hidden /> },
        { href: `${base}/ozet`, label: "Raporlar", icon: <ChartColumn aria-hidden /> },
      ] },
      { heading: "Başvuru ve kabul", items: [
        { href: `${base}/basvurular`, label: "Başvurular", icon: <ClipboardList aria-hidden /> },
        { href: `${base}/kabul`, label: "Kabul ve davetler", icon: <UserCheck aria-hidden /> },
      ] },
      { heading: "Eğitim kampı", items: [
        { href: `${base}/egitim`, label: "Oturumlar", icon: <GraduationCap aria-hidden /> },
        { href: `${base}/yoklama`, label: "Yoklama", icon: <QrCode aria-hidden /> },
        { href: `${base}/yaratici`, label: "Yaratıcı girdiler", icon: <Palette aria-hidden /> },
        { href: `${base}/ucretler`, label: "Eğitmen ücretleri", icon: <Banknote aria-hidden /> },
      ] },
      { heading: "Game Jam", items: [
        { href: `${base}/takimlar`, label: "Takımlar", icon: <UsersRound aria-hidden /> },
        { href: `${base}/jam`, label: "Jam süreci", icon: <Timer aria-hidden /> },
        { href: `${base}/oyun`, label: "Oyunlar", icon: <Gamepad2 aria-hidden /> },
        { href: `${base}/juri`, label: "Jüri ve sonuçlar", icon: <Scale aria-hidden /> },
      ] },
      { heading: "İletişim ve belgeler", items: [
        { href: `${base}/duyurular`, label: "Duyurular", icon: <Megaphone aria-hidden /> },
        { href: `${base}/medya`, label: "Medya", icon: <Images aria-hidden /> },
        { href: `${base}/sertifikalar`, label: "Sertifikalar", icon: <Award aria-hidden /> },
      ] },
      { heading: "Yönetim", items: [
        { href: `${base}/uyeler`, label: "Üyeler ve roller", icon: <Users aria-hidden /> },
        { href: `${base}/butce`, label: "Bütçe ve sponsorlar", icon: <Wallet aria-hidden /> },
        { href: `${base}/ayarlar`, label: "Ayarlar", icon: <Settings aria-hidden /> },
      ] },
    ];
  }

  const items: NavItem[] = [{ href: base, label: "Genel bakış", icon: <LayoutDashboard aria-hidden /> }];
  const add = (ok: boolean, path: string, label: string, icon: NavItem["icon"]) => { if (ok) items.push({ href: `${base}/${path}`, label, icon }); };
  add(can(actor, "training.access", r), "egitim", "Eğitim kampı", <CalendarDays aria-hidden />);
  add(can(actor, "attendance.access", r), "yoklama", "Yoklama", <QrCode aria-hidden />);
  add(can(actor, "payroll.view_own", r), "ucretler", "Hakedişlerim", <Banknote aria-hidden />);
  add(can(actor, "creative.submit", r), "yaratici", "Yaratıcı girdilerim", <Palette aria-hidden />);
  add(can(actor, "team.access", r), "takimlar", "Takımım", <UsersRound aria-hidden />);
  add(can(actor, "jam.access", r), "jam", can(actor, "jam.support", r) ? "Destek talepleri" : "Game Jam alanım", can(actor, "jam.support", r) ? <LifeBuoy aria-hidden /> : <Timer aria-hidden />);
  add(can(actor, "submission.access", r), "oyun", "Oyun teslimim", <Gamepad2 aria-hidden />);
  add(can(actor, "judging.score", r), "juri", "Değerlendirme", <Scale aria-hidden />);
  add(can(actor, "media.access", r), "medya", "Medya galerisi", <Images aria-hidden />);
  add(can(actor, "certificate.access", r), "sertifikalar", "Sertifikalarım", <Award aria-hidden />);
  return [{ items }];
}
