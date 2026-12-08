import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/modules/identity/actions";
import { can, type Actor, type Role } from "@/modules/identity/authorization";

export const ROLE_LABELS: Record<Role, string> = {
  organizer: "Organizatör",
  instructor: "Eğitmen",
  assistant_instructor: "Yardımcı eğitmen",
  jury: "Jüri",
  participant: "Katılımcı",
  applicant: "Başvuru adayı",
};

export const STATUS_BADGE: Record<string, string> = {
  draft: "Taslak",
  published: "Yayında",
  archived: "Arşiv",
};

export function workspaceTitleFor(actor: Actor, eventId?: string): string {
  if (actor.isSystemAdmin) return "Sistem Yönetimi";
  const roles = eventId
    ? actor.memberships.filter((m) => m.eventId === eventId).map((m) => m.role)
    : actor.memberships.map((m) => m.role);
  const set = new Set(roles);
  if (set.has("organizer")) return "Organizatör Paneli";
  if (set.has("instructor") || set.has("assistant_instructor")) return "Eğitmen Çalışma Alanı";
  if (set.has("jury")) return "Jüri Değerlendirme Masası";
  if (set.has("participant")) return "Katılımcı Portalı";
  return "Aday Portalı";
}

/** Üst gezinme çubuğu (tüm panel sayfaları ortak; rol rozeti, bildirimler, hesap, çıkış). */
export function PanelTopbar({
  userName,
  workspaceLabel,
  unreadCount = 0,
}: {
  userName: string;
  workspaceLabel: string;
  unreadCount?: number;
}) {
  return (
    <header className="border-b-[3px] border-[var(--border)] bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-pixel text-lg font-bold">
            BAÜN<span className="text-accent">/JAM</span>
          </Link>
          <span className="text-muted">/</span>
          <Link href="/panel" className="border-2 border-[var(--border)] bg-surface-2 px-2.5 py-0.5 font-mono text-xs font-bold">
            {workspaceLabel}
          </Link>
        </div>
        <nav aria-label="Kullanıcı menüsü" className="flex flex-wrap items-center gap-3 text-sm">
          <Link href="/arsiv" className="underline-offset-4 hover:underline">Arşiv</Link>
          <Link href="/panel/bildirimler" className="underline-offset-4 hover:underline">
            Bildirimler{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </Link>
          <Link href="/panel/hesap" className="font-medium underline underline-offset-4 hover:text-accent">
            {userName}
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="px-btn bg-surface px-3 py-1.5 text-xs">Çıkış</button>
          </form>
        </nav>
      </div>
    </header>
  );
}

type NavItem = { href: string; label: string; key: string };
type NavGroup = { heading: string; items: NavItem[] };

/**
 * Etkinlik içi çalışma alanı iskeleti.
 * Sol menü YALNIZCA kullanıcının bu etkinlikteki rolüne ait modülleri gösterir (rol ayrımı).
 */
export function EventShell({
  actor,
  userName,
  event,
  active,
  unreadCount = 0,
  children,
}: {
  actor: Actor;
  userName: string;
  event: { id: string; slug: string; name: string; year: number; status: string };
  active: string;
  unreadCount?: number;
  children: ReactNode;
}) {
  const base = `/panel/etkinlik/${event.slug}`;
  const r = { eventId: event.id };
  const isOrg = can(actor, "event.manage", r);

  const groups: NavGroup[] = [];

  if (isOrg) {
    groups.push(
      {
        heading: "Genel & Kurulum",
        items: [
          { key: "genel", href: base, label: "Genel Bakış" },
          { key: "ozet", href: `${base}/ozet`, label: "Özet & Raporlar" },
          { key: "ayarlar", href: `${base}/ayarlar`, label: "Etkinlik Ayarları" },
          { key: "uyeler", href: `${base}/uyeler`, label: "Üyeler & Roller" },
        ],
      },
      {
        heading: "Başvuru & Kabul",
        items: [
          { key: "basvurular", href: `${base}/basvurular`, label: "Başvurular & Seçim" },
          { key: "kabul", href: `${base}/kabul`, label: "Kabul & Davetler" },
        ],
      },
      {
        heading: "Eğitim Kampı",
        items: [
          { key: "egitim", href: `${base}/egitim`, label: "Eğitim Oturumları" },
          { key: "yoklama", href: `${base}/yoklama`, label: "Yoklama & Risk" },
          { key: "ucretler", href: `${base}/ucretler`, label: "Eğitmen Ücretleri" },
          { key: "yaratici", href: `${base}/yaratici`, label: "Yaratıcı Girdiler" },
        ],
      },
      {
        heading: "Game Jam & Jüri",
        items: [
          { key: "takimlar", href: `${base}/takimlar`, label: "Takımlar" },
          { key: "jam", href: `${base}/jam`, label: "Tema, Süre & Destek" },
          { key: "oyun", href: `${base}/oyun`, label: "Oyunlar & Yayın" },
          { key: "juri", href: `${base}/juri`, label: "Jüri, Ödül & Sonuç" },
        ],
      },
      {
        heading: "İletişim, Belge & Finans",
        items: [
          { key: "duyurular", href: `${base}/duyurular`, label: "Duyurular" },
          { key: "medya", href: `${base}/medya`, label: "Medya & Moderasyon" },
          { key: "sertifikalar", href: `${base}/sertifikalar`, label: "Sertifikalar" },
          { key: "butce", href: `${base}/butce`, label: "Sponsor & Bütçe" },
        ],
      },
    );
  } else {
    const ownItems: NavItem[] = [{ key: "genel", href: base, label: "Genel Bakış" }];
    if (can(actor, "training.access", r)) ownItems.push({ key: "egitim", href: `${base}/egitim`, label: "Eğitim Kampı" });
    if (can(actor, "attendance.access", r)) {
      ownItems.push({
        key: "yoklama",
        href: `${base}/yoklama`,
        label: can(actor, "attendance.manage", r) ? "Yoklama & QR" : "QR Yoklama Ver",
      });
    }
    if (can(actor, "payroll.view_own", r)) ownItems.push({ key: "ucretler", href: `${base}/ucretler`, label: "Hakedişlerim" });
    if (can(actor, "creative.submit", r)) ownItems.push({ key: "yaratici", href: `${base}/yaratici`, label: "Yaratıcı Girdilerim" });
    if (can(actor, "team.access", r)) ownItems.push({ key: "takimlar", href: `${base}/takimlar`, label: "Takımım" });
    if (can(actor, "jam.access", r)) {
      ownItems.push({
        key: "jam",
        href: `${base}/jam`,
        label: can(actor, "jam.support", r) ? "Destek Talepleri" : "Game Jam Alanım",
      });
    }
    if (can(actor, "submission.access", r)) ownItems.push({ key: "oyun", href: `${base}/oyun`, label: "Oyun Teslimim" });
    if (can(actor, "judging.score", r)) ownItems.push({ key: "juri", href: `${base}/juri`, label: "Jüri Değerlendirme" });
    if (can(actor, "media.access", r)) ownItems.push({ key: "medya", href: `${base}/medya`, label: "Medya Galerisi" });
    if (can(actor, "certificate.access", r)) ownItems.push({ key: "sertifikalar", href: `${base}/sertifikalar`, label: "Sertifikalarım" });
    groups.push({ heading: workspaceTitleFor(actor, event.id), items: ownItems });
  }

  const eventRoles = actor.memberships.filter((m) => m.eventId === event.id).map((m) => ROLE_LABELS[m.role]);
  const roleText = actor.isSystemAdmin ? "Sistem yöneticisi" : eventRoles.join(" · ");

  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={userName} workspaceLabel={workspaceTitleFor(actor, event.id)} unreadCount={unreadCount} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[240px_1fr]">
        <aside aria-label="Etkinlik menüsü" className="space-y-5">
          <div className="px-card p-4">
            <Link href="/panel" className="font-mono text-xs underline underline-offset-4">← Tüm etkinlikler</Link>
            <div className="mt-2 font-pixel text-lg font-bold leading-snug">{event.name}</div>
            <div className="mt-1 font-mono text-xs text-muted">
              {event.year} · {STATUS_BADGE[event.status] ?? event.status}
            </div>
            {roleText && (
              <div className="mt-2 inline-block border-2 border-[var(--border)] bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-bold">
                {roleText}
              </div>
            )}
            <div className="mt-3 border-t border-[var(--border)] pt-2 text-xs">
              <Link href={event.status === "archived" ? `/arsiv/${event.slug}` : `/etkinlik/${event.slug}`} className="underline underline-offset-4">
                Herkese açık sayfa ↗
              </Link>
            </div>
          </div>

          <nav className="space-y-4">
            {groups.map((g) => (
              <div key={g.heading} className="space-y-1">
                <div className="px-2 font-mono text-[11px] font-bold uppercase tracking-widest text-muted">{g.heading}</div>
                <ul className="space-y-1">
                  {g.items.map((item) => (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={item.key === active ? "page" : undefined}
                        className={`block border-2 px-3 py-2 text-sm font-medium transition-colors ${
                          item.key === active
                            ? "border-[var(--border)] bg-band text-on-band font-bold"
                            : "border-transparent hover:border-[var(--border)] hover:bg-surface"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">{children}</main>
      </div>
    </div>
  );
}
