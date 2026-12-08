import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTR } from "@/lib/datetime";
import { restoreThemeAction } from "@/modules/events/actions";
import { getTheme, listThemeHistory } from "@/modules/events/service";
import { ThemeForm } from "@/modules/events/ui/EventForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Etkinlik teması — BAUNTEK Game Jam" };

export default async function ThemePage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const [theme, history] = await Promise.all([getTheme(e.id), listThemeHistory(actor, e.id)]);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href={`/panel/etkinlik/${e.slug}`} className="text-sm font-medium underline underline-offset-4">← {e.name}</Link>
      <h1 className="mb-6 mt-4 font-pixel text-3xl font-bold">Tema</h1>
      <SettingsNav slug={e.slug} active="tema" />

      <section className="px-card mb-8 p-6">
        <ThemeForm eventId={e.id} v={theme} />
      </section>

      <section className="px-card p-6">
        <h2 className="mb-1 text-xl font-bold">Tema geçmişi</h2>
        <p className="mb-4 text-sm text-muted">Her kayıt korunur. Geri yüklemek eski değerleri yeni bir sürüm olarak uygular.</p>
        {history.length === 0 ? <p className="text-muted">Henüz kaydedilmiş tema yok (varsayılan tema kullanılıyor).</p> : (
          <ul className="space-y-2">
            {history.map((h, i) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-2">
                <span className="text-sm">
                  <span className="font-mono">{formatDateTR(h.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                  {" — "}{h.palette} · {h.font} · {h.homeLayout}{i === 0 && <strong className="ml-2">(güncel)</strong>}
                </span>
                {i > 0 && (
                  <form action={restoreThemeAction}>
                    <input type="hidden" name="eventId" value={e.id} />
                    <input type="hidden" name="versionId" value={h.id} />
                    <button type="submit" className="px-btn px-3 py-1 text-sm">Geri yükle</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
