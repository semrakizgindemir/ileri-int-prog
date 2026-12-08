import type { Metadata } from "next";
import Link from "next/link";
import { getEventsByIds } from "@/modules/events/service";
import { logoutAction } from "@/modules/identity/actions";
import { requireUser } from "@/modules/identity/context";

export const metadata: Metadata = { title: "Panel — BAUNTEK Game Jam" };

const ROLE_LABEL: Record<string, string> = {
  organizer: "Organizatör", instructor: "Eğitmen", assistant_instructor: "Yardımcı eğitmen",
  jury: "Jüri", participant: "Katılımcı", applicant: "Başvuru sahibi",
};

export default async function PanelPage() {
  const { user, actor } = await requireUser();
  const events = await getEventsByIds([...new Set(actor.memberships.map((m) => m.eventId))]);
  const nameOf = new Map(events.map((e) => [e.id, e]));

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b-[3px] border-[var(--border)] pb-4">
        <Link href="/" className="font-pixel text-lg font-bold">BAÜN<span className="text-accent">/JAM</span></Link>
        <div className="flex items-center gap-4">
          <Link href="/panel/hesap" className="text-sm font-medium underline underline-offset-4 hover:text-accent">{user.fullName}</Link>
          <form action={logoutAction}><button className="px-btn bg-surface px-4 py-2 text-sm">Çıkış</button></form>
        </div>
      </header>

      <h1 className="font-pixel text-3xl font-bold">Merhaba, {user.fullName.split(" ")[0]}</h1>
      {actor.isSystemAdmin && <p className="mt-2 inline-block border-[3px] border-[var(--border)] bg-surface-2 px-3 py-1 text-sm font-bold">Sistem yöneticisi</p>}
      {actor.isSystemAdmin && <Link href="/panel/yonetim/kullanicilar" className="px-btn mt-4 inline-flex px-4 py-2">Kullanıcıları yönet</Link>}
      {actor.isSystemAdmin && <Link href="/panel/yonetim/etkinlikler" className="px-btn mt-4 ml-3 inline-flex px-4 py-2">Etkinlikleri yönet</Link>}
      {actor.isSystemAdmin && <Link href="/panel/yonetim/fakulteler" className="px-btn mt-4 ml-3 inline-flex px-4 py-2">Fakülteler</Link>}

      <h2 className="mb-3 mt-8 text-xl font-bold">Etkinliklerin</h2>
      {actor.memberships.length === 0 ? (
        <p className="px-card p-6 text-muted">Henüz bir etkinlikte rolün yok.</p>
      ) : (
        <ul className="space-y-3">
          {actor.memberships.map((m) => {
            const ev = nameOf.get(m.eventId);
            return ev ? (
              <li key={`${m.eventId}-${m.role}`}>
                <Link href={`/panel/etkinlik/${ev.slug}`} className="px-card px-card-hover flex items-center justify-between p-4">
                  <span className="font-bold">{ev.name} <span className="font-mono text-sm font-normal text-muted">{ev.year}</span></span>
                  <span className="border-2 border-[var(--border)] px-2 py-0.5 font-mono text-xs font-bold">{ROLE_LABEL[m.role]}</span>
                </Link>
              </li>
            ) : null;
          })}
        </ul>
      )}
    </main>
  );
}
