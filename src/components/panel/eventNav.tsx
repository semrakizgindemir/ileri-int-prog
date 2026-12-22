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
        { top: true, href: base, label: "Genel bakış", icon: <LayoutDashboard aria-hidden /> },
        { top: true, href: `${base}/ozet`, label: "Raporlar", icon: <ChartColumn aria-hidden /> },
      ] },
      { heading: "Başvuru ve kabul", items: [
        { stage: 0, href: `${base}/basvurular`, label: "Başvurular", icon: <ClipboardList aria-hidden /> },
        { stage: 1, href: `${base}/kabul`, label: "Kabul ve davetler", icon: <UserCheck aria-hidden /> },
      ] },
      { heading: "Eğitim kampı", items: [
        { stage: 2, href: `${base}/egitim`, label: "Oturumlar", icon: <GraduationCap aria-hidden /> },
        { stage: 2, href: `${base}/yoklama`, label: "Yoklama", icon: <QrCode aria-hidden /> },
        { stage: 2, href: `${base}/yaratici`, label: "Yaratıcı girdiler", icon: <Palette aria-hidden /> },
        { stage: 2, href: `${base}/ucretler`, label: "Eğitmen ücretleri", icon: <Banknote aria-hidden /> },
      ] },
      { heading: "Game Jam", items: [
        { stage: 3, href: `${base}/takimlar`, label: "Takımlar", icon: <UsersRound aria-hidden /> },
        { stage: 3, href: `${base}/jam`, label: "Jam süreci", icon: <Timer aria-hidden /> },
        { stage: 3, href: `${base}/oyun`, label: "Oyunlar", icon: <Gamepad2 aria-hidden /> },
        { stage: 4, href: `${base}/juri`, label: "Jüri ve sonuçlar", icon: <Scale aria-hidden /> },
      ] },
      { heading: "İletişim ve belgeler", items: [
        { top: true, href: `${base}/duyurular`, label: "Duyurular", icon: <Megaphone aria-hidden /> },
        { stage: 5, href: `${base}/medya`, label: "Medya", icon: <Images aria-hidden /> },
        { stage: 5, href: `${base}/sertifikalar`, label: "Sertifikalar", icon: <Award aria-hidden /> },
      ] },
      { heading: "Yönetim", items: [
        { top: true, href: `${base}/uyeler`, label: "Üyeler ve roller", icon: <Users aria-hidden /> },
        { top: true, href: `${base}/butce`, label: "Bütçe ve sponsorlar", icon: <Wallet aria-hidden /> },
        { top: true, href: `${base}/ayarlar`, label: "Ayarlar", icon: <Settings aria-hidden /> },
      ] },
    ];
  }

  const items: NavItem[] = [{ top: true, href: base, label: "Genel bakış", icon: <LayoutDashboard aria-hidden /> }];
  const STAGE: Record<string, number> = { egitim: 2, yoklama: 2, ucretler: 2, yaratici: 2, takimlar: 3, jam: 3, oyun: 3, juri: 4, medya: 5, sertifikalar: 5 };
  const add = (ok: boolean, path: string, label: string, icon: NavItem["icon"]) => { if (ok) items.push({ href: `${base}/${path}`, label, icon, stage: STAGE[path] }); };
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
